import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fixture } from '../../test/fixtures';
import { mockJournal, operation } from '../../test/operation-journal';
import { renderApp } from '../../test/render-app';
import { OPERATION_KIND } from './labels';

const cases = [
  { kind: 'create_invoice', list: 'invoices', heading: 'Invoices', entry: 'new', submit: 'Create invoice', fields: [[/^Amount \(sat\)/, '2500']] },
  { kind: 'connect_peer', list: 'peers', heading: 'Peers', entry: 'new', submit: 'Review connection', fields: [[/^Node public key/, fixture('peers_page').items[0].pubkey], [/^Host/, 'peer.example.invalid'], [/^Port/, '9735']] },
  { kind: 'open_channel', list: 'channels', heading: 'Channels', entry: 'new', submit: 'Review channel open', fields: [[/^Peer public key/, fixture('peers_page').items[0].pubkey], [/^Channel size \(sat\)/, '1000000'], [/^Fee rate/, '2']] },
  { kind: 'close_channel', list: 'channels', heading: 'Channels', entry: `${fixture('channels_page').items[0].id}/close`, submit: 'Review close', fields: [[/^Fee rate/, '2']] },
  { kind: 'send_onchain', list: 'onchain', heading: 'On-chain', entry: 'send', submit: 'Review send', fields: [[/^Address/, 'SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE'], [/^Amount \(sat\)/, '10000'], [/^Fee rate/, '2']] },
  { kind: 'new_address', list: 'onchain', heading: 'On-chain', entry: 'receive', submit: 'Create address', fields: [] },
] as const;

describe.each(cases)('$kind route sheet', ({ kind, list, heading, entry, submit, fields }) => {
  const listPath = `/nodes/lnd-lab/${list}`;
  const path = `${listPath}/${entry}`;

  it('opens the list action in its surface without dropping selection or cursor', async () => {
    const selected = list === 'channels' ? fixture('channels_page').items[0].id : list === 'peers' ? fixture('peers_page').items[0].pubkey : list === 'invoices' ? fixture('invoices_page').items[0].payment_hash : fixture('transactions_page').items[0].txid;
    const view = renderApp(`${listPath}?selected=${selected}&cursor=synthetic`);
    const money = kind === 'create_invoice' || kind === 'send_onchain' || kind === 'new_address';
    const trigger = await screen.findByRole(money ? 'button' : 'link', { name: new RegExp(`^${OPERATION_KIND[kind]}`) });
    const search = view.router.state.location.search;
    await view.user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: money ? 'Send and receive' : OPERATION_KIND[kind] });
    expect(view.router.state.location.pathname).toBe(money ? listPath : path);
    expect(view.router.state.location.search).toEqual(money ? { ...search, [kind === 'send_onchain' ? 'send' : 'receive']: 1, action: kind } : search);
    if (money) {
      await view.user.click(within(dialog).getByRole('button', { name: 'Back' }));
      await within(dialog).findByRole('menuitem', { name: 'Pay invoice' });
      await view.user.keyboard('{Escape}');
    } else await view.user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(view.router.state.location.pathname).toBe(listPath));
    expect(view.router.state.location.search).toEqual(search);
  });

  it('cold-loads the form over its list, closes without losing search, and reopens with Back', async () => {
    const selected = list === 'channels' ? fixture('channels_page').items[0].id : list === 'peers' ? fixture('peers_page').items[0].pubkey : 'a'.repeat(64);
    const view = renderApp(`${path}?selected=${selected}&cursor=synthetic`);
    const dialog = await screen.findByRole('dialog', { name: OPERATION_KIND[kind] });
    const background = screen.getByRole('heading', { name: heading });
    const search = view.router.state.location.search;
    await view.user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe(listPath));
    expect(view.router.state.location.search).toEqual(search);
    expect(screen.getByRole('heading', { name: heading })).toBe(background);
    view.history.back();
    expect(await screen.findByRole('dialog', { name: OPERATION_KIND[kind] })).toBeInTheDocument();
  });

  it('replaces the form with an operation URL; only observed kinds require a non-dismissible review', async () => {
    const created = operation(kind);
    const calls = mockJournal({ created });
    const view = renderApp(`${path}?cursor=synthetic`);
    const dialog = await screen.findByRole('dialog', { name: OPERATION_KIND[kind] });
    for (const [label, value] of fields) await view.user.type(await within(dialog).findByLabelText(label), value);
    await view.user.click(await within(dialog).findByRole('button', { name: submit }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe(`${listPath}/review/${created.id}`));
    const review = await screen.findByRole('dialog', { name: OPERATION_KIND[kind] });
    expect(view.history.length).toBe(1);
    if (kind === 'create_invoice' || kind === 'new_address') {
      await within(review).findByRole('button', { name: 'Close' });
      expect(calls.confirms).toHaveLength(1);
      expect(calls.authorizes).toEqual([]);
      expect(within(review).queryByRole('button', { name: 'Discard review' })).not.toBeInTheDocument();
      await view.user.click(within(review).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(view.router.state.location.pathname).toBe(listPath));
      expect(view.router.state.location.search).toMatchObject({ cursor: 'synthetic' });
      return;
    }
    await within(review).findByRole('button', { name: 'Discard review' });
    expect(calls.confirms).toEqual([]);
    expect(fireEvent(review, new Event('cancel', { cancelable: true }))).toBe(false);
    await view.user.click(within(review).getByRole('button', { name: 'Discard review' }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe(path));
    expect(view.router.state.location.search).toMatchObject({ cursor: 'synthetic' });
  });

  it('cold-loads review and result over the list and closes the result to the list', async () => {
    const current = operation(kind, 'succeeded', 'completed', true);
    mockJournal({ created: current });
    const view = renderApp(`${listPath}/review/${current.id}?cursor=synthetic`);
    const dialog = await screen.findByRole('dialog', { name: OPERATION_KIND[kind] });
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    const receipt = kind === 'create_invoice' ? 'Invoice receipt' : kind === 'new_address' ? 'Address receipt' : null;
    if (receipt) await within(dialog).findByRole('region', { name: receipt });
    else await within(dialog).findByRole('heading', { name: 'Result' });
    await view.user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe(listPath));
    expect(view.router.state.location.search).toMatchObject({ cursor: 'synthetic' });
  });

  it('cold-loads an awaiting review without creating or confirming an operation', async () => {
    const current = operation(kind);
    const calls = mockJournal({ created: current });
    renderApp(`${listPath}/review/${current.id}`);
    const dialog = await screen.findByRole('dialog', { name: OPERATION_KIND[kind] });
    expect(await within(dialog).findByRole('button', { name: 'Discard review' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(calls.creates).toEqual([]);
    expect(calls.confirms).toEqual([]);
  });
});
