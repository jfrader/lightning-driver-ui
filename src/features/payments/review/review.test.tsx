import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { fixture } from '../../../test/fixtures';
import { setWideLayout } from '../../../test/environment';
import { mockJournal, operation } from '../../../test/operation-journal';
import { openTechnicalDetails } from '../../../test/queries';
import { renderApp } from '../../../test/render-app';
import { api, safeError, server } from '../../../test/server';
import { assertion } from '../../../test/webauthn-mock';
import { nodeKeys } from '../../../api/node-queries';

const webauthn = vi.hoisted(() => ({ startAuthentication: vi.fn(), startRegistration: vi.fn() }));
vi.mock('@simplewebauthn/browser', async (importOriginal) =>
  (await import('../../../test/webauthn-mock')).webauthnModule(importOriginal, webauthn),
);

const review = () => operation('pay_invoice');
const PATH = `/nodes/lnd-lab/operations/${review().id}`;
const RECIPIENT = review().review.destination ?? '';

function deferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('payment review', () => {
  beforeEach(() => {
    // Discard only exists beside the primary action on desktop; the phone back link discards.
    setWideLayout(true);
  });

  it('rechecks real time on interaction even if the expiry timer has not fired', async () => {
    const calls = mockJournal({ created: review() });
    const { queryClient } = renderApp(PATH);
    const button = await screen.findByRole('button', { name: 'Pay with passkey' });
    const mutationsBefore = queryClient.getMutationCache().getAll().length;
    vi.setSystemTime(new Date(review().review.expires_at));
    fireEvent.click(button);
    expect(queryClient.getMutationCache().getAll()).toHaveLength(mutationsBefore);
    expect(calls.authorizes).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });

  it('removes confirmation exactly at expiry while the display clock is paused', async () => {
    const calls = mockJournal({ created: review() });
    const { queryClient } = renderApp(PATH);
    await screen.findByRole('button', { name: 'Pay with passkey' });
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const deadline = new Date(Date.now() + 1_234).toISOString();
    const updated = { ...review(), review: { ...review().review, expires_at: deadline } };
    await act(async () => {
      queryClient.setQueryData(nodeKeys.operation(updated.node_id, updated.id), updated);
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(() => vi.advanceTimersByTimeAsync(1_233));
    expect(screen.getByRole('button', { name: 'Pay with passkey' })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByRole('button', { name: 'Pay with passkey' })).not.toBeInTheDocument();
    expect(screen.getByText('This review expired.')).toBeInTheDocument();
    expect(calls.authorizes).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });

  it('shows what the passkey approves from the server review', async () => {
    mockJournal({ created: review() });
    const { user } = renderApp(PATH);

    // First test in the file: allow for cold module loading when the whole suite runs in parallel.
    expect(await screen.findByRole('button', { name: 'Pay with passkey' }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('Not sent')).toBeInTheDocument();
    expect(screen.getByText(/^expires/)).toHaveTextContent('expires 12:05:00 UTC');
    expect(screen.getByText('Pay Lightning invoice').nextElementSibling).toHaveTextContent('2,500 sat');
    const fee = screen.getByText('Maximum routing fee').nextElementSibling;
    expect(fee).toHaveTextContent('1 sat');
    expect(fee).toHaveTextContent('0.04%');
    expect(screen.getByText('Maximum total').nextElementSibling).toHaveTextContent('2,501 sat');
    expect(screen.queryByText(/Hard cap|at most/)).not.toBeInTheDocument();
    expect(screen.getByTitle(RECIPIENT)).toHaveTextContent(RECIPIENT);
    expect(screen.getByText('Description').nextElementSibling).toHaveTextContent('Synthetic payment');
    expect(screen.getByRole('button', { name: 'Discard review' })).toBeEnabled();

    const limits = screen.getByRole('button', { name: 'Policy limits' });
    expect(limits).toHaveAttribute('aria-expanded', 'false');
    await user.click(limits);
    expect(screen.getByText('Highest allowed fee cap').nextElementSibling).toHaveTextContent('100 sat');
    await openTechnicalDetails(user);
    expect(screen.getByText('Invoice expires').nextElementSibling).toHaveTextContent('13:00:00');
  });

  it.each(['amount_msat', 'max_fee_msat'])('never totals an absent %s as zero', async (field) => {
    const created = review();
    Object.assign(field === 'amount_msat' ? created.review : created.review.fee, { [field]: null });
    mockJournal({ created });
    renderApp(PATH);
    expect((await screen.findByText('Maximum total')).nextElementSibling).toHaveTextContent('Not reported');
  });

  it.each(['fee', 'digest', 'balance', 'freshness', 'policy', 'description'])('requires a new review after a %s change', async (field) => {
    const created = review();
    const calls = mockJournal({ created });
    const { queryClient } = renderApp(PATH);
    await screen.findByRole('button', { name: 'Pay with passkey' });
    const updated = review();
    act(() => {
      if (field === 'balance' || field === 'freshness') {
        const change = field === 'balance' ? { channel_spendable_msat: '4000000' } : { stale: true };
        queryClient.setQueryData(nodeKeys.detail(created.node_id, 'balances'), { ...fixture('balances'), ...change });
      } else if (field === 'policy') {
        queryClient.setQueryData(nodeKeys.detail(created.node_id, 'policy'), { ...fixture('node_policy'), revision: 'new' });
      } else if (field === 'description') {
        const bolt11 = fixture('pay_invoice_request').params.bolt11;
        queryClient.setQueryData([...nodeKeys.detail(created.node_id, 'decode'), bolt11], { ...fixture('decode'), description: 'Replaced' });
      } else {
        if (field === 'fee') updated.review.fee.max_fee_msat = '2000';
        else updated.review.digest = 'f'.repeat(64);
        queryClient.setQueryData(nodeKeys.operation(created.node_id, created.id), updated);
      }
    });
    await screen.findByText('Start a new review');
    expect(screen.getByText('Description').nextElementSibling).toHaveTextContent('Synthetic payment');
    expect(screen.getByText('Maximum total').nextElementSibling).toHaveTextContent('2,501 sat');
    expect(screen.queryByRole('button', { name: 'Pay with passkey' })).not.toBeInTheDocument();
    expect(calls.authorizes).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });

  it('takes the description from the request when the operation carries one', async () => {
    const withDescription = review();
    Object.assign(withDescription.request.params, { description: 'Reviewed text from the request' });
    mockJournal({ created: withDescription });
    renderApp(PATH);
    await screen.findByRole('button', { name: 'Pay with passkey' });
    expect(screen.getByText('Description').nextElementSibling).toHaveTextContent('Reviewed text from the request');
  });

  it('keeps a balance failure local and checks it again before enabling confirmation', async () => {
    mockJournal({ created: review() });
    server.use(http.get(api('/nodes/:nodeId/balances'), () =>
      HttpResponse.json(safeError('storage_unavailable', 'Storage is unavailable.'), { status: 503 }),
    ));
    const { user } = renderApp(PATH);
    await screen.findByText('Storage is unavailable.');
    expect(screen.getByText('Maximum total').nextElementSibling).toHaveTextContent('2,501 sat');
    expect(screen.queryByRole('button', { name: 'Pay with passkey' })).not.toBeInTheDocument();
    server.use(http.get(api('/nodes/:nodeId/balances'), () => HttpResponse.json(fixture('balances'))));
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Pay with passkey' });
  });

  it.each([
    ['decodes to another payment hash', () => HttpResponse.json({ ...fixture('decode'), payment_hash: 'f'.repeat(64) })],
    ['cannot be decoded', () => HttpResponse.json(safeError('invalid_invoice', 'Invalid invoice.'), { status: 422 })],
  ])('offers no confirmation when the invoice %s', async (_label, decode) => {
    const calls = mockJournal({ created: review() });
    server.use(http.post(api('/nodes/:nodeId/decode'), decode));
    renderApp(PATH);

    expect(await screen.findByText('The invoice could not be checked again.')).toBeInTheDocument();
    expect(screen.getByText('Nothing was sent.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay with passkey' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard review' })).toBeInTheDocument();
    expect(calls.authorizes).toEqual([]);
  });

  it('is never autofocused and no key outside the button authorizes', async () => {
    const calls = mockJournal({ created: review() });
    const { user } = renderApp(PATH);
    const pay = await screen.findByRole('button', { name: 'Pay with passkey' });

    expect(pay).not.toHaveFocus();
    await user.keyboard('{Enter}{Control>}{Enter}{/Control}{Meta>}{Enter}{/Meta} ');
    expect(calls.authorizes).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });
});

describe('node switching during a confirmation', () => {
  it('locks the node chooser from the sent confirm until it answers', async () => {
    webauthn.startAuthentication.mockResolvedValue(assertion);
    const gate = deferred();
    const calls = mockJournal({ created: review() });
    server.use(
      http.post(api('/nodes/:nodeId/operations/:operationId/confirm'), async () => {
        calls.confirms.push({ nodeId: 'lnd-lab', operationId: review().id, body: null });
        await gate.promise;
        return HttpResponse.json({ ...review(), state: 'pending', stage: 'submitted' }, { status: 202 });
      }),
    );
    const { user, queryClient } = renderApp(PATH);
    const chooser = await screen.findByRole('combobox', { name: 'Node' });
    expect(chooser).toBeEnabled();

    await user.click(await screen.findByRole('button', { name: 'Pay with passkey' }));

    await waitFor(() => expect(calls.confirms).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Node' })).toBeDisabled());
    expect(screen.getByText('Sending…')).toBeInTheDocument();

    await act(async () => {
      queryClient.setQueryData(nodeKeys.detail(review().node_id, 'balances'), { ...fixture('balances'), stale: true });
    });
    expect(screen.queryByText('Start a new review')).not.toBeInTheDocument();
    gate.resolve();
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Node' })).toBeEnabled());
    expect(screen.queryByText('Sending…')).not.toBeInTheDocument();
  });
});
