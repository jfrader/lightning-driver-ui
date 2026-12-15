import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { nodeKeys } from '../../api/node-queries';
import { formatDateTime } from '../../lib/time';
import { fixture } from '../../test/fixtures';
import { mockJournal, operation } from '../../test/operation-journal';
import { renderApp } from '../../test/render-app';
import { api, safeError, server } from '../../test/server';

vi.mock('@simplewebauthn/browser', async (importOriginal) =>
  (await import('../../test/webauthn-mock')).webauthnModule(importOriginal, {
    startAuthentication: vi.fn(),
    startRegistration: vi.fn(),
  }),
);

const PEER = fixture('peers_page').items[0].pubkey;
const CHANNEL = fixture('channels_page').items[0];

function serveNode(overrides: Record<string, unknown>) {
  server.use(http.get(api('/nodes/lnd-lab'), () => HttpResponse.json({ ...fixture('node_lnd'), ...overrides })));
}

function withCapability(key: string, reason: string) {
  const node = fixture('node_lnd');
  return { capabilities: { ...node.capabilities, [key]: { enabled: false, reason } } };
}

describe('blocked forms', () => {
  it.each([
    ['an unverified identity', '/payments/new', { identity_pubkey: null }, 'The node identity is not verified.'],
    ['an unknown network', '/invoices/new', { network: 'unknown' }, 'The node identity is not verified.'],
    ['a syncing node', '/onchain/send', withCapability('send_onchain', 'syncing'), 'The node is syncing.'],
    ['an unsupported backend', '/peers/new', withCapability('connect_peer', 'unsupported'), 'LND gRPC does not support this action in Lightning Driver.'],
    ['an offline node', '/channels/new', withCapability('open_channel', 'node_offline'), 'The node is offline.'],
  ])('renders the reason and no field for %s', async (_label, path, overrides, reason) => {
    serveNode(overrides);
    renderApp(`/nodes/lnd-lab${path}`);
    const scope = within(await screen.findByRole('dialog'));
    expect(await scope.findByText(reason)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Review|Check invoice/ })).not.toBeInTheDocument();
  });
});

describe('pay invoice form', () => {
  it('checks the invoice without a lightning: prefix and shows what it says', async () => {
    const decodes: unknown[] = [];
    server.use(
      http.post(api('/nodes/:nodeId/decode'), async ({ request }) => {
        decodes.push(await request.json());
        return HttpResponse.json(fixture('decode'));
      }),
    );
    const { user } = renderApp('/nodes/lnd-lab/payments/new');
    await user.type(await screen.findByLabelText(/^Invoice/), '  LIGHTNING:SYNTHETIC_BOLT11_PAYMENT_NOT_PAYABLE ');
    await user.click(screen.getByRole('button', { name: 'Check invoice' }));

    expect(await screen.findByText('Recipient node')).toBeInTheDocument();
    expect(decodes).toEqual([{ bolt11: 'SYNTHETIC_BOLT11_PAYMENT_NOT_PAYABLE' }]);
    expect(screen.queryByLabelText(/^Amount \(/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Routing fee cap \(/)).toHaveValue('1');
  });

  it.each([
    ['expired', { expired: true }, 'This invoice expired at 13:00:00 UTC.'],
    ['for another network', { network: 'testnet', network_matches_node: false }, 'This invoice is for Testnet. LND lab is on Regtest.'],
    ['of an unverified node network', { network_matches_node: null }, 'The network of this node is not verified. Payments are disabled.'],
  ])('refuses an invoice that is %s', async (_label, decoded, sentence) => {
    server.use(http.post(api('/nodes/:nodeId/decode'), () => HttpResponse.json({ ...fixture('decode'), ...decoded })));
    const { user } = renderApp('/nodes/lnd-lab/payments/new');
    await user.type(await screen.findByLabelText(/^Invoice/), 'SYNTHETIC_BOLT11_PAYMENT_NOT_PAYABLE');
    await user.click(screen.getByRole('button', { name: 'Check invoice' }));

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review payment' })).not.toBeInTheDocument();
  });

  it('says when the text is not an invoice', async () => {
    server.use(
      http.post(api('/nodes/:nodeId/decode'), () => HttpResponse.json(safeError('invalid_invoice', 'Invalid.'), { status: 422 })),
    );
    const { user } = renderApp('/nodes/lnd-lab/payments/new');
    await user.type(await screen.findByLabelText(/^Invoice/), 'not-an-invoice');
    await user.click(screen.getByRole('button', { name: 'Check invoice' }));
    expect(await screen.findByText('This is not a valid BOLT11 invoice.')).toBeInTheDocument();
  });

  it('asks for an amount only for an amountless invoice, and bounds the fee cap', async () => {
    const calls = mockJournal({ created: operation('pay_invoice') });
    server.use(http.post(api('/nodes/:nodeId/decode'), () => HttpResponse.json({ ...fixture('decode'), amount_msat: null })));
    const { user } = renderApp('/nodes/lnd-lab/payments/new');
    await user.type(await screen.findByLabelText(/^Invoice/), 'SYNTHETIC_BOLT11_PAYMENT_NOT_PAYABLE');
    await user.click(screen.getByRole('button', { name: 'Check invoice' }));
    expect(await screen.findByText('Amount not set in invoice')).toBeInTheDocument();

    const feeCap = screen.getByLabelText(/^Routing fee cap \(/);
    await user.clear(feeCap);
    await user.type(feeCap, '100.001');
    await user.click(screen.getByRole('button', { name: 'Review payment' }));

    expect(await screen.findByText('Enter an amount for this invoice.')).toBeInTheDocument();
    expect(screen.getByText('The fee cap for this node is at most 100 sat.')).toBeInTheDocument();
    expect(calls.creates).toEqual([]);

    await user.type(screen.getByLabelText(/^Amount \(sat\)/), '1500');
    await user.clear(feeCap);
    await user.type(feeCap, '0');
    await user.click(screen.getByRole('button', { name: 'Review payment' }));
    await screen.findByRole('heading', { name: 'Review payment' });
    expect(calls.creates[0]?.body).toMatchObject({ params: { amount_msat: '1500000', max_fee_msat: '0' } });
  });
});

describe('connect peer form', () => {
  it('splits a pasted pubkey@host:port and has no default port', async () => {
    const calls = mockJournal({ created: operation('connect_peer') });
    const { user } = renderApp('/nodes/lnd-lab/peers/new');
    const port = await screen.findByLabelText(/^Port/);
    expect(port).toHaveValue('');

    await user.click(screen.getByLabelText(/^Node public key/));
    await user.paste(`${PEER}@peer.example.invalid`);
    expect(screen.getByLabelText(/^Host/)).toHaveValue('peer.example.invalid');
    expect(port).toHaveValue('');
    expect(calls.creates).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Review connection' }));
    expect(await screen.findByText('Enter a port from 1 to 65535.')).toBeInTheDocument();
    await user.type(port, '9735');
    await user.click(screen.getByRole('button', { name: 'Review connection' }));
    await screen.findByRole('heading', { name: 'Review connection' });
    expect(calls.creates[0]?.body).toEqual(operation('connect_peer').request);
  });
});

describe('on-chain fee selection', () => {
  const estimates = fixture('fee_estimates');
  const normal = { ...estimates.normal, fee_rate_sat_vbyte: '7' };

  async function openSend(overrides: Record<string, unknown>, rate = '2') {
    server.use(http.get(api('/nodes/:nodeId/fee-estimates'), () => HttpResponse.json({ ...estimates, ...overrides })));
    const request = fixture('send_onchain_request');
    const review = fixture('send_onchain_review');
    request.params.fee_rate_sat_vbyte = rate;
    review.fee.fee_rate_sat_vbyte = rate;
    const calls = mockJournal({ created: { ...operation('send_onchain'), request, review } });
    const { user, queryClient } = renderApp('/nodes/lnd-lab/onchain/send');
    await user.type(await screen.findByLabelText(/^Address/), 'SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE');
    await user.type(screen.getByLabelText(/^Amount \(sat\)/), '10000');
    await screen.findByRole('button', { name: /^Priority/ });
    return {
      user, calls, queryClient, field: screen.getByLabelText(/^Fee rate/),
      review: () => user.click(screen.getByRole('button', { name: 'Review send' })),
    };
  }

  it.each([
    ['missing', { normal: null }, 'Normal rate unavailable.'],
    ['stale', { stale: true }, 'Normal estimate is stale.'],
    ['above policy', { normal: { ...normal, fee_rate_sat_vbyte: '101' } }, 'Normal rate outside node limits.'],
  ] as const)('requires an explicit rate when Normal is %s', async (state, overrides, reason) => {
    const { calls, field, review, user } = await openSend(overrides);
    expect(field).toBeRequired();
    expect(field).toHaveAccessibleDescription(expect.stringContaining(`${reason} Choose or enter a rate.`));
    if (state === 'stale') expect(screen.getByText('Stale')).toBeVisible();
    if (state === 'above policy') expect(screen.getByRole('button', { name: /^Normal/ })).toBeDisabled();
    await review();
    expect(field).toBeInvalid();
    expect(calls.creates).toEqual([]);
    await user.type(field, '2');
    await review();
    await screen.findByRole('heading', { name: 'Review send' });
    expect(calls.creates[0]?.body).toEqual(operation('send_onchain').request);
    expect(screen.queryByText('Normal default')).not.toBeInTheDocument();
  });

  it.each([['blank', '7'], ['tier', '4'], ['custom', '9']])('uses the resolved rate for a %s selection', async (choice, rate) => {
    const { user, calls, field, review } = await openSend({ normal }, rate);
    expect(field).not.toBeRequired();
    expect(field).toHaveAccessibleDescription(expect.stringContaining('Default: Normal 7 sat/vB.'));
    if (choice === 'tier') await user.click(screen.getByRole('button', { name: /^Priority/ }));
    if (choice === 'custom') {
      await user.type(field, '101');
      await review();
      expect(screen.getByText('Enter a whole fee rate from 1 to 100 sat/vB.')).toBeVisible();
      expect(calls.creates).toEqual([]);
      await user.clear(field);
      await user.type(field, '9');
    }
    await review();
    await screen.findByRole('heading', { name: 'Review send' });
    expect(calls.creates.map(call => call.body)).toEqual([{
      kind: 'send_onchain',
      params: {
        address: 'SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE', amount_sat: '10000',
        fee_rate_sat_vbyte: rate,
      },
    }]);
    if (choice !== 'blank') expect(screen.queryByText('Normal default')).not.toBeInTheDocument();
  });

  it('keeps the original default timestamp and marks a later stale observation in review', async () => {
    const { queryClient, review } = await openSend({ observed_at: null });
    const title = formatDateTime(estimates.normal.estimated_at);
    expect(within(screen.getByRole('dialog')).getByText(/^Observed /)).toHaveAttribute('title', title);
    await review();
    await screen.findByText('Normal default');
    act(() => {
      queryClient.setQueryData(nodeKeys.detail(estimates.node_id, 'fee-estimates'), { ...estimates, normal: null, stale: true });
    });
    expect(await screen.findByText('Stale')).toBeVisible();
    expect(within(screen.getByRole('dialog')).getByText(/^Observed /)).toHaveAttribute('title', title);
    expect(screen.getByText('Start a new review')).toBeVisible();
  });
});

describe('open channel form', () => {
  it('keeps a typed fee rate while estimates load, fail and retry', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(api('/nodes/:nodeId/fee-estimates'), async () => {
      await gate;
      return HttpResponse.json(safeError('storage_unavailable', 'Storage is unavailable.'), { status: 503 });
    }));
    const { user } = renderApp('/nodes/lnd-lab/channels/new');
    const input = await screen.findByLabelText(/^Fee rate/);
    expect(input.closest('form')?.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    await user.type(input, '7');
    release();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    server.use(http.get(api('/nodes/:nodeId/fee-estimates'), () => HttpResponse.json(fixture('fee_estimates'))));
    await user.click(retry);
    await screen.findByRole('button', { name: /^Normal/ });
    expect(input).toHaveValue('7');
  });

  it('prefills the peer from the peer inspector and says whether it is connected', async () => {
    renderApp(`/nodes/lnd-lab/channels/new?peer=${PEER}`);
    expect(await screen.findByLabelText(/^Peer public key/)).toHaveValue(PEER);
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(within(screen.getByRole('radiogroup', { name: 'Visibility' })).getByRole('radio', { name: 'Public' })).toBeChecked();
  });

  it('picks a connected peer from the peer list into the same key field', async () => {
    const { user } = renderApp('/nodes/lnd-lab/channels/new');
    const picker = await screen.findByRole('combobox', { name: 'Peer' });
    await user.click(picker);
    await user.click(await screen.findByRole('option', { name: new RegExp(PEER.slice(0, 10)) }));
    expect(screen.getByLabelText(/^Peer public key/)).toHaveValue(PEER);
    expect(await screen.findByText('Connected')).toBeInTheDocument();
  });
});

describe('close channel form', () => {
  it('names the channel being closed and creates its review with the route channel', async () => {
    const calls = mockJournal({ created: operation('close_channel') });
    const { user } = renderApp(`/nodes/lnd-lab/channels/${CHANNEL.id}/close`);
    expect(await screen.findByText('Cooperative close only. The peer must be online.')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByText('Capacity').nextElementSibling).toHaveTextContent('1,000,000 sat');
    expect(within(screen.getByRole('dialog')).getByText('Remote balance').nextElementSibling).toHaveTextContent('499,999.877 sat');

    await user.type(screen.getByLabelText(/^Fee rate/), '2');
    await user.click(screen.getByRole('button', { name: 'Review close' }));
    await screen.findByRole('heading', { name: 'Review channel close' });
    expect(calls.creates[0]?.body).toEqual({ kind: 'close_channel', params: { channel_id: CHANNEL.id, fee_rate_sat_vbyte: '2' } });
  });

  it('finds a filtered-only channel without inheriting the list state or cursor', async () => {
    const page = fixture('channels_page');
    server.use(http.get(api('/nodes/lnd-lab/channels'), ({ request }) => {
      const query = new URL(request.url).searchParams;
      const state = query.get('state');
      if (state === CHANNEL.state) {
        return HttpResponse.json(query.get('cursor') === 'active-next' ? page : { ...page, items: [], next_cursor: 'active-next' });
      }
      return HttpResponse.json({ ...page, items: [], truncated: !state && !query.has('cursor') });
    }));
    renderApp(`/nodes/lnd-lab/channels/${CHANNEL.id}/close?state=closed&cursor=closed-next`);
    expect(await screen.findByRole('button', { name: 'Review close' })).toBeEnabled();
  });

  it('keeps an incomplete snapshot distinct from absence', async () => {
    server.use(http.get(api('/nodes/lnd-lab/channels'), () =>
      HttpResponse.json({ ...fixture('channels_page'), items: [], truncated: true })));
    renderApp('/nodes/lnd-lab/channels/unknown/close');
    expect(await screen.findByText('The channel list is incomplete.')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Fee rate/)).not.toBeInTheDocument();
  });

  it('keeps loading through the last page and retries a cursor error from the start', async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const page = fixture('channels_page');
    let requested = false;
    let expired = false;
    server.use(http.get(api('/nodes/lnd-lab/channels'), async ({ request }) => {
      if (!new URL(request.url).searchParams.has('cursor')) {
        return HttpResponse.json(expired ? page : { ...page, items: [], next_cursor: 'next' });
      }
      requested = true;
      await pending;
      expired = true;
      return HttpResponse.json(safeError('cursor_expired', 'Snapshot expired.'), { status: 410 });
    }));
    const { user } = renderApp(`/nodes/lnd-lab/channels/${CHANNEL.id}/close`);
    const form = within(await screen.findByRole('dialog'));
    await waitFor(() => expect(requested).toBe(true));
    expect(form.getByTestId('local-region').querySelector('[aria-busy="true"]')).toBeInTheDocument();
    release();
    await form.findByText('Snapshot expired.');
    expect(form.queryByText(/not on this node/)).not.toBeInTheDocument();
    await user.click(form.getByRole('button', { name: 'Try again' }));
    expect(await form.findByRole('button', { name: 'Review close' })).toBeEnabled();
  });

  it('refuses a channel only after exhausting the node list', async () => {
    let lastPage = false;
    server.use(http.get(api('/nodes/lnd-lab/channels'), ({ request }) => {
      const page = fixture('channels_page');
      lastPage = new URL(request.url).searchParams.get('cursor') === 'last';
      return HttpResponse.json(lastPage ? page : { ...page, items: [], next_cursor: 'last' });
    }));
    renderApp('/nodes/lnd-lab/channels/no-such-channel/close');
    expect(await screen.findByText("This channel is not on this node's channel list.")).toBeInTheDocument();
    expect(lastPage).toBe(true);
    expect(screen.queryByLabelText(/^Fee rate/)).not.toBeInTheDocument();
  });
});

describe('new address form', () => {
  it('creates and confirms one native SegWit address even after a double press', async () => {
    const calls = mockJournal({ created: operation('new_address') });
    const { user } = renderApp('/nodes/lnd-lab/onchain/receive');
    await user.dblClick(await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Create address' }));
    await screen.findByRole('heading', { name: 'Address operation' });
    expect(calls.creates.map((call) => call.body)).toEqual([{ kind: 'new_address', params: { address_type: 'p2wpkh' } }]);
    expect(calls.confirms).toHaveLength(1);
    expect(calls.authorizes).toEqual([]);
  });
});

describe('server create errors', () => {
  it('places a field error on its field', async () => {
    server.use(
      http.post(api('/nodes/:nodeId/operations'), () =>
        HttpResponse.json(safeError('invalid_address', 'This address is not valid for Regtest.', 'not_dispatched'), { status: 422 }),
      ),
    );
    const { user } = renderApp('/nodes/lnd-lab/onchain/send');
    await user.type(await screen.findByLabelText(/^Address/), 'bcrt1qwrongnetwork');
    await user.type(screen.getByLabelText(/^Amount \(sat\)/), '10000');
    await user.type(screen.getByLabelText(/^Fee rate/), '2');
    await user.click(screen.getByRole('button', { name: 'Review send' }));

    expect(await screen.findByText('This address is not valid for Regtest.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Address/)).toBeInvalid();
    expect(screen.queryByText('Check the details')).not.toBeInTheDocument();
  });

  it('points to the unresolved operation that blocks a new one', async () => {
    const busy = safeError('resource_busy', 'Busy.', 'not_dispatched', operation('pay_invoice').id);
    server.use(http.post(api('/nodes/:nodeId/operations'), () => HttpResponse.json(busy, { status: 409 })));
    const { user } = renderApp('/nodes/lnd-lab/onchain/receive');
    await user.click(await screen.findByRole('button', { name: 'Create address' }));

    expect(await screen.findByText('Another operation on this node is unresolved.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View operation' })).toHaveAttribute(
      'href',
      `/nodes/lnd-lab/operations/${operation('pay_invoice').id}`,
    );
  });
});
