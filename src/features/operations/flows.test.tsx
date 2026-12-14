import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { nodeKeys } from '../../api/node-queries';
import { fixture } from '../../test/fixtures';
import { mockJournal, operation } from '../../test/operation-journal';
import { renderApp } from '../../test/render-app';
import { api, safeError, server, writableNode } from '../../test/server';

vi.mock('@simplewebauthn/browser', async (importOriginal) =>
  (await import('../../test/webauthn-mock')).webauthnModule(importOriginal, {
    startAuthentication: vi.fn(),
    startRegistration: vi.fn(),
  }),
);

describe('immutable non-payment reviews', () => {
  it.each([
    ['send_onchain', 'Send with passkey', { amount_sat: '20000' }, 'amount'],
    ['create_invoice', 'Create invoice', { amount_msat: '5000000' }, 'amount'],
    ['new_address', 'New address', { digest: 'f'.repeat(64) }, 'commitment'],
    ['open_channel', 'Open channel with passkey', { policy_revision: 'new' }, 'policy'],
    ['close_channel', 'Close channel with passkey', { fee: { ...fixture('close_channel_review').fee, fee_rate_sat_vbyte: '5' } }, 'fee'],
    ['connect_peer', 'Connect', { peer_pubkey: '02' + 'a'.repeat(64) }, 'peer'],
    ['disconnect_peer', 'Disconnect', { peer_pubkey: '02' + 'b'.repeat(64) }, 'peer'],
  ] as const)('blocks a same-id %s replacement until a new review', async (kind, name, change, reason) => {
    const created = operation(kind);
    const calls = mockJournal({ created });
    const { queryClient, user } = renderApp(`/nodes/${created.node_id}/operations/${created.id}`);
    const key = nodeKeys.operation(created.node_id, created.id);
    expect(await screen.findByRole('button', { name })).toBeEnabled();
    act(() => {
      queryClient.setQueryData(key, { ...created, review: { ...created.review, ...change } });
    });
    await screen.findByText('Start a new review');
    expect(screen.getByText(new RegExp(`${reason} changed`, 'i'))).toBeVisible();
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    if (kind === 'send_onchain') {
      expect(screen.getByText('10,000 sat')).toBeVisible();
      expect(screen.queryByText('20,000 sat')).not.toBeInTheDocument();
    }
    act(() => {
      queryClient.setQueryData(key, created);
      queryClient.setQueryData(nodeKeys.summary(created.node_id), { ...writableNode, label: 'Renamed node' });
    });
    await waitFor(() => expect(screen.getByText('From').nextElementSibling).toHaveTextContent('Renamed node'));
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    if (kind === 'send_onchain') {
      await user.click(screen.getByRole('button', { name: 'Start a new review' }));
      expect(await screen.findByRole('button', { name: 'Review send' })).toBeInTheDocument();
    }
    expect(calls.authorizes).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });

  it('keeps confirmation on an equivalent review with new observation metadata', async () => {
    const created = operation('send_onchain');
    mockJournal({ created });
    const { queryClient } = renderApp(`/nodes/${created.node_id}/operations/${created.id}`);
    const name = 'Send with passkey';
    await screen.findByRole('button', { name });
    act(() => {
      queryClient.setQueryData(nodeKeys.operation(created.node_id, created.id), {
        ...structuredClone(created), updated_at: '2026-10-21T12:00:30Z',
      });
      queryClient.setQueryData(nodeKeys.summary(created.node_id), { ...writableNode, label: 'Renamed node' });
    });
    await waitFor(() => expect(screen.getByText('From').nextElementSibling).toHaveTextContent('Renamed node'));
    expect(screen.getByRole('button', { name })).toBeEnabled();
    expect(screen.queryByText('Start a new review')).not.toBeInTheDocument();
  });

  it('invalidates the send when its policy bounds change without a revision bump', async () => {
    const created = operation('send_onchain');
    mockJournal({ created });
    const { queryClient } = renderApp(`/nodes/${created.node_id}/operations/${created.id}`);
    const key = nodeKeys.detail(created.node_id, 'policy');
    const policy = fixture('node_policy');
    queryClient.setQueryData(key, policy);
    await screen.findByRole('button', { name: 'Send with passkey' });
    act(() => {
      queryClient.setQueryData(key, { ...policy, send_onchain_sat: { ...policy.send_onchain_sat, max: '9000' } });
    });
    await screen.findByText('Start a new review');
    expect(screen.queryByRole('button', { name: 'Send with passkey' })).not.toBeInTheDocument();
  });

  it.each(['request', 'policy', 'freshness', 'fee estimate freshness'])('blocks a changed %s for a send', async (field) => {
    const created = operation('send_onchain');
    mockJournal({ created });
    const { queryClient } = renderApp(`/nodes/${created.node_id}/operations/${created.id}`);
    await screen.findByRole('button', { name: 'Send with passkey' });
    act(() => {
      if (field === 'policy') {
        queryClient.setQueryData(nodeKeys.detail(created.node_id, 'policy'), { ...fixture('node_policy'), revision: 'new' });
      } else if (field === 'freshness') {
        queryClient.setQueryData(nodeKeys.summary(created.node_id), { ...writableNode, status: { ...writableNode.status, stale: true } });
      } else if (field === 'fee estimate freshness') {
        queryClient.setQueryData(nodeKeys.detail(created.node_id, 'fee-estimates'), { ...fixture('fee_estimates'), stale: true });
      } else {
        queryClient.setQueryData(nodeKeys.operation(created.node_id, created.id), {
          ...created, request: { ...created.request, params: { ...created.request.params, address: 'another-address' } },
        });
      }
    });
    await screen.findByText('Start a new review');
    expect(screen.queryByRole('button', { name: 'Send with passkey' })).not.toBeInTheDocument();
  });
});

describe('receive', () => {
  it('creates and confirms the invoice with one action, then shows copy and QR without review', async () => {
    const calls = mockJournal({
      created: operation('create_invoice'),
      confirm: () => HttpResponse.json(operation('create_invoice', 'succeeded', 'completed', true)),
    });
    const { user, router } = renderApp('/nodes/lnd-lab/invoices/new');

    await user.type(await screen.findByLabelText(/^Amount \(sat\)/), '2500');
    await user.type(screen.getByLabelText(/^Description/), 'Coffee');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' }));

    await screen.findByRole('img', { name: 'Invoice QR code' });
    expect(router.state.location.pathname).toBe(`/nodes/lnd-lab/invoices/review/${operation('create_invoice').id}`);
    expect(calls.creates.map((call) => call.body)).toEqual([
      { kind: 'create_invoice', params: { amount_msat: '2500000', description: 'Coffee', expiry_seconds: 3600 } },
    ]);
    expect(screen.queryByRole('heading', { name: 'Review invoice' })).not.toBeInTheDocument();

    expect(await screen.findByRole('img', { name: 'Invoice QR code' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy Invoice' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Invoice value' }).textContent).toBe('SYNTHETIC_BOLT11_CREATED_NOT_PAYABLE');
    expect(calls.confirms).toEqual([
      expect.objectContaining({ body: { review_digest: operation('create_invoice').review.digest, authorization_id: null } }),
    ]);
    expect(calls.authorizes).toEqual([]);
  });

  it('sends amounts beyond the JavaScript safe integer range exactly', async () => {
    const calls = mockJournal({ created: operation('create_invoice') });
    const { user } = renderApp('/nodes/lnd-lab/invoices/new');

    await user.type(await screen.findByLabelText(/^Amount \(sat\)/), '9007199254740.993');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' }));

    await screen.findByRole('heading', { name: 'Invoice operation' });
    expect(calls.creates[0]?.body).toEqual({
      kind: 'create_invoice',
      params: { amount_msat: '9007199254740993', description: '', expiry_seconds: 3600 },
    });
  });

  it('opens an unanswered local confirmation for observation without offering another automatic confirm', async () => {
    const calls = mockJournal({ created: operation('create_invoice'), confirm: () => HttpResponse.error() });
    const { user, router } = renderApp('/nodes/lnd-lab/invoices/new');
    await user.type(await screen.findByLabelText(/^Amount \(sat\)/), '2500');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' }));

    expect(await screen.findByText('No answer to the confirmation')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/nodes/lnd-lab/invoices/review/${operation('create_invoice').id}`);
    expect(router.state.location.search).toMatchObject({ confirmation: 'unanswered' });
    expect(screen.queryByRole('heading', { name: 'Review invoice' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Create invoice' })).not.toBeInTheDocument();
    expect(calls.confirms).toHaveLength(1);
    expect(calls.authorizes).toEqual([]);
  });

  it.each(['1 2', '1,2', '١٢', '1e3'])('keeps the typed entry %j as typed and creates nothing', async (text) => {
    const calls = mockJournal({ created: operation('create_invoice') });
    const { user } = renderApp('/nodes/lnd-lab/invoices/new');
    const amount = await screen.findByLabelText(/^Amount \(sat\)/);

    await user.type(amount, text);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' }));

    expect(amount).toHaveValue(text);
    expect(await screen.findByText('Use digits and a decimal point only, without spaces or commas.')).toBeInTheDocument();
    expect(calls.creates).toEqual([]);
  });

  it('refuses to change the unit of an invalid entry instead of rereading its digits', async () => {
    const { user } = renderApp('/nodes/lnd-lab/invoices/new');
    await user.type(await screen.findByLabelText(/^Amount \(sat\)/), '0.1234');

    await user.click(within(screen.getByRole('radiogroup', { name: 'Amount unit' })).getByRole('radio', { name: 'BTC' }));

    expect(screen.getByLabelText(/^Amount \(sat\)/)).toHaveValue('0.1234');
    expect(screen.getByText('Correct the amount before changing the unit.')).toBeInTheDocument();
  });

  it('keeps typed digits worth the same amount when the unit changes', async () => {
    const calls = mockJournal({ created: operation('create_invoice') });
    const { user } = renderApp('/nodes/lnd-lab/invoices/new');

    await user.type(await screen.findByLabelText(/^Amount \(sat\)/), '150000');
    await user.click(within(screen.getByRole('radiogroup', { name: 'Amount unit' })).getByRole('radio', { name: 'BTC' }));
    expect(screen.getByLabelText(/^Amount \(BTC\)/)).toHaveValue('0.0015');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' }));

    await screen.findByRole('heading', { name: 'Invoice operation' });
    expect(calls.creates[0]?.body).toMatchObject({ params: { amount_msat: '150000000' } });
  });

  it('reuses the idempotency key for the same intent and starts a new one when inputs change', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(api('/nodes/:nodeId/operations'), ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        return HttpResponse.json(safeError('storage_unavailable', 'Storage is unavailable.', 'not_dispatched'), { status: 503 });
      }),
    );
    const { user } = renderApp('/nodes/lnd-lab/invoices/new');
    const amount = await screen.findByLabelText(/^Amount \(sat\)/);
    const create = within(screen.getByRole('dialog')).getByRole('button', { name: 'Create invoice' });

    await user.type(amount, '1000');
    await user.click(create);
    await screen.findByText('Storage is unavailable.');
    await user.click(create);
    await user.type(amount, '0');
    await user.click(create);

    await vi.waitFor(() => expect(keys).toHaveLength(3));
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });
});

describe('channel and on-chain reviews', () => {
  it('reviews a channel open through the form and shows the server review before any passkey', async () => {
    const calls = mockJournal({ created: operation('open_channel') });
    const { user } = renderApp('/nodes/lnd-lab/channels/new');

    await user.type(await screen.findByLabelText(/^Peer public key/), operation('open_channel').review.peer_pubkey ?? '');
    await user.type(screen.getByLabelText(/^Channel size \(sat\)/), '1000000');
    await user.click(await screen.findByRole('button', { name: /^Normal/ }));
    await user.click(within(screen.getByRole('radiogroup', { name: 'Visibility' })).getByRole('radio', { name: 'Private' }));
    await user.click(screen.getByRole('button', { name: 'Review channel open' }));

    expect(await screen.findByRole('button', { name: 'Open channel with passkey' })).toBeInTheDocument();
    expect(screen.getByText('Open channel', { selector: 'p' }).nextElementSibling).toHaveTextContent('1,000,000 sat');
    expect(screen.getByText('Channel capacity from this node')).toBeInTheDocument();
    expect(screen.getByText('Fee rate').closest('div')).toHaveTextContent('Requested; the final fee can differ2 sat/vB');
    expect(screen.getByText('Visibility').nextElementSibling).toHaveTextContent('Private');
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
    expect(calls.creates[0]?.body).toEqual(operation('open_channel').request);
    expect(calls.confirms).toEqual([]);
  });

  it('rejects a channel size outside the node policy before creating a review', async () => {
    const calls = mockJournal({ created: operation('open_channel') });
    const { user } = renderApp('/nodes/lnd-lab/channels/new');

    await user.type(await screen.findByLabelText(/^Peer public key/), operation('open_channel').review.peer_pubkey ?? '');
    await user.type(screen.getByLabelText(/^Channel size \(sat\)/), '50000');
    await user.type(screen.getByLabelText(/^Fee rate/), '2');
    await user.click(screen.getByRole('button', { name: 'Review channel open' }));

    expect(await screen.findByText('Enter an amount from 100,000 sat to 10,000,000 sat.')).toBeInTheDocument();
    expect(calls.creates).toEqual([]);
  });

  it('reviews a fixed-amount on-chain send with its fee estimate marked as an estimate', async () => {
    const calls = mockJournal({ created: operation('send_onchain') });
    const { user } = renderApp('/nodes/lnd-lab/onchain/send');

    await user.type(await screen.findByLabelText(/^Address/), 'SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE');
    await user.type(screen.getByLabelText(/^Amount \(sat\)/), '10000');
    await user.type(screen.getByLabelText(/^Fee rate/), '2');
    await user.click(screen.getByRole('button', { name: 'Review send' }));

    expect(await screen.findByRole('button', { name: 'Send with passkey' })).toBeInTheDocument();
    expect(screen.getByTitle('SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE')).toBeInTheDocument();
    expect(screen.getByText('Estimated fee').closest('div')).toHaveTextContent('Estimate200 sat');
    expect(calls.creates[0]?.body).toEqual(operation('send_onchain').request);
  });

  it('labels a broadcast send as not yet confirmed', async () => {
    mockJournal({
      created: operation('send_onchain', 'succeeded', 'broadcast', true),
    });
    renderApp(`/nodes/lnd-lab/operations/${operation('send_onchain').id}`);

    expect(await screen.findByText('Broadcast by the node. Not yet in a block.')).toBeInTheDocument();
    expect(screen.queryByText('Confirmed on chain')).not.toBeInTheDocument();
  });
});
