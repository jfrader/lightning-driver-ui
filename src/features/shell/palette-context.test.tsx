import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, expect, it } from 'vitest';
import { peersQueryOptions } from '../../api/node-queries';
import { setWideLayout } from '../../test/environment';
import { fixture } from '../../test/fixtures';
import { mockJournal, operation } from '../../test/operation-journal';
import { openTechnicalDetails } from '../../test/queries';
import { renderApp } from '../../test/render-app';
import { api, bitcoinNode, readOnlyNode, server } from '../../test/server';

const channel = fixture('channels_page').items[0];
const peer = fixture('peers_page').items[0];
const peers = `/nodes/lnd-lab/peers?selected=${peer.pubkey}`;
const disconnect = /^Disconnect peer 03444444…444444/;
const other = { ...peer, pubkey: `02${'a'.repeat(64)}` };

beforeEach(() => setWideLayout(true));

function mockUnknownPeer() {
  const page = fixture('channels_page');
  const items = [{ ...channel, peer_pubkey: null }];
  server.use(http.get(api('/nodes/:nodeId/channels'), () => HttpResponse.json({ ...page, items })));
}

it('shows an unknown peer in the row and inspector and disables the contextual close command', async () => {
  mockUnknownPeer();
  const view = renderApp('/nodes/lnd-lab/channels');
  const row = await screen.findByText('Unknown peer');
  await view.user.click(row);
  const close = await screen.findByRole('button', { name: 'Close channel' });
  expect(close).toBeDisabled();
  expect(close).toHaveAccessibleDescription('Cannot review a close with an unknown peer.');
  const inspector = within(screen.getByRole('complementary', { name: 'Selected channel' }));
  expect(inspector.getAllByText('Unknown peer')[0]).toBeVisible();
  await openTechnicalDetails(view.user);
  expect(inspector.getAllByText('Unknown peer')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: /Copy peer/i })).toBeNull();
  await view.user.keyboard('{Control>}k{/Control}');
  await view.user.type(await screen.findByRole('combobox', { name: 'Go to' }), channel.id);
  const option = screen.getByRole('option', { name: /^Close channel/ });
  expect(option).toHaveAttribute('aria-disabled', 'true');
  expect(option).toHaveTextContent('Cannot review a close with an unknown peer.');
  await view.user.keyboard('{Enter}');
  expect(view.router.state.location.pathname).toBe('/nodes/lnd-lab/channels');
});

it('blocks direct close links when the channel lookup reports no peer', async () => {
  mockUnknownPeer();
  renderApp(`/nodes/lnd-lab/channels/${channel.id}/close`);
  const form = within(await screen.findByRole('dialog', { name: 'Close channel' }));
  await form.findByText('Cannot review a close with an unknown peer.');
  expect(form.queryByRole('button', { name: 'Review close' })).toBeNull();
});

it('opens the named close workflow by keyboard and preserves the inspected page through explicit review', async () => {
  const calls = mockJournal({ created: operation('close_channel') });
  const view = renderApp(`/nodes/lnd-lab/channels?state=active&cursor=synthetic&selected=${channel.id}`);
  await screen.findByRole('link', { name: 'Close channel…' });
  await view.user.keyboard('{Control>}k{/Control}');
  const input = await screen.findByRole('combobox', { name: 'Go to' });
  await view.user.type(input, channel.id);
  expect(screen.getByRole('option')).toHaveTextContent('Close channel cccccccc…:0');
  await view.user.keyboard('{Enter}');
  const form = within(await screen.findByRole('dialog', { name: 'Close channel' }));
  const fee = await form.findByLabelText(/^Fee rate/);
  expect(view.router.state.location.search).toEqual({ state: 'active', cursor: 'synthetic', selected: channel.id });
  expect(calls.creates).toEqual([]);
  await view.user.type(fee, '2{Enter}');
  await screen.findByRole('heading', { name: 'Review channel close' });
  expect(calls.creates.map(call => call.body)).toEqual([{ kind: 'close_channel', params: { channel_id: channel.id, fee_rate_sat_vbyte: '2' } }]);
  expect(calls.confirms).toEqual([]);
});

it('opens a peer-specific entry without creating anything, then uses the inspector review', async () => {
  const page = fixture('peers_page');
  server.use(http.get(api('/nodes/:nodeId/peers'), () => HttpResponse.json({ ...page, items: [other, peer] })));
  const calls = mockJournal({ created: operation('disconnect_peer') });
  const view = renderApp(`${peers}&cursor=synthetic&palette=1`);
  await view.user.type(await screen.findByRole('combobox', { name: 'Go to' }), peer.pubkey);
  await view.user.click(await screen.findByRole('option', { name: disconnect }));
  const form = within(await screen.findByRole('dialog', { name: 'Disconnect peer' }));
  const button = await form.findByRole('button', { name: 'Disconnect peer…' });
  expect(form.getByTitle(peer.pubkey)).toHaveTextContent(peer.pubkey);
  expect(view.router.state.location.search).toEqual({ cursor: 'synthetic', selected: peer.pubkey });
  expect(calls.creates).toEqual([]);
  await view.user.click(button);
  await screen.findByRole('heading', { name: 'Review disconnect' });
  expect(screen.getByText('Channels with this peer are inactive while it is disconnected.')).toBeInTheDocument();
  expect(calls.creates.map(call => call.body)).toEqual([{ kind: 'disconnect_peer', params: { pubkey: peer.pubkey } }]);
  expect(calls.confirms).toEqual([]);
});

it('rejects a disconnect entry that names a different connected peer than the inspector', async () => {
  server.use(http.get(api('/nodes/lnd-lab/peers'), () => HttpResponse.json({ ...fixture('peers_page'), items: [other, peer] })));
  const view = renderApp(`/nodes/lnd-lab/peers/${other.pubkey}/disconnect?selected=${peer.pubkey}`);
  await screen.findByRole('link', { name: /Open peer 03444444/ });
  const form = within(await screen.findByRole('dialog', { name: 'Disconnect peer' }));
  await form.findByText('No connected peer selected on this page.');
  expect(form.queryByRole('button', { name: 'Disconnect peer…' })).toBeNull();
  expect(view.router.state.location.search.selected).toBe(peer.pubkey);
});

it('does not reuse the previous page or a Lightning selection on a Bitcoin node', async () => {
  const page = fixture('peers_page');
  server.use(http.get(api('/nodes/lnd-lab/peers'), ({ request }) =>
    HttpResponse.json(new URL(request.url).searchParams.has('cursor') ? { ...page, items: [other] } : page)));
  const view = renderApp(`${peers}&palette=1`);
  await screen.findByRole('option', { name: disconnect });
  await act(() => view.router.navigate({ to: '.', search: { selected: peer.pubkey, cursor: 'next', palette: 1 } }));
  await screen.findByText('This peer is not on the loaded page.');
  expect(screen.queryByRole('option', { name: /^Disconnect peer/ })).toBeNull();
  await act(() => view.router.navigate({
    to: '/nodes/$nodeId/peers', params: { nodeId: bitcoinNode.id }, search: { selected: peer.pubkey, palette: 1 },
  }));
  await screen.findByRole('option', { name: 'Peers' });
  expect(screen.queryByRole('option', { name: /^Disconnect peer/ })).toBeNull();
});

it('drops the command as soon as the inspector selection clears', async () => {
  const view = renderApp(`${peers}&palette=1`);
  await screen.findByRole('option', { name: disconnect });
  await act(() => view.router.navigate({ to: '.', search: { palette: 1 } }));
  await screen.findByRole('option', { name: 'Connect peer…' });
  expect(screen.queryByRole('option', { name: disconnect })).toBeNull();
});

it('cannot execute the active keyboard option after its peer disconnects', async () => {
  const view = renderApp(`${peers}&palette=1`);
  await screen.findByRole('option', { name: disconnect });
  await view.user.type(screen.getByRole('combobox', { name: 'Go to' }), 'disconnect');
  const key = peersQueryOptions('lnd-lab', {}).queryKey;
  act(() => {
    view.queryClient.setQueryData(key, old => old && { ...old, items: old.items.map(item => ({ ...item, connected: false })) });
  });
  await waitFor(() => expect(screen.queryAllByRole('option')).toHaveLength(0));
  await view.user.keyboard('{Enter}');
  expect(view.router.state.location.pathname).toBe('/nodes/lnd-lab/peers');
  expect(view.router.state.location.search.palette).toBe(1);
});

it('rejects a click on the old option before the replacement page has painted', async () => {
  const view = renderApp(`${peers}&palette=1`);
  const option = await screen.findByRole('option', { name: disconnect });
  act(() => {
    view.queryClient.setQueryData(peersQueryOptions('lnd-lab', {}).queryKey, old => old && { ...old, items: [other] });
    option.click();
  });
  await waitFor(() => expect(view.router.state.location.search.palette).toBeUndefined());
  expect(view.router.state.location.pathname).toBe('/nodes/lnd-lab/peers');
  expect(screen.queryByRole('dialog', { name: 'Disconnect peer' })).toBeNull();
});

it.each(['closing', 'missing'])('does not offer close for a %s channel', async state => {
  const page = fixture('channels_page');
  if (state === 'closing') page.items[0].state = state;
  server.use(http.get(api('/nodes/:nodeId/channels'), () => HttpResponse.json(page)));
  const view = renderApp(`/nodes/lnd-lab/channels?selected=${state === 'closing' ? channel.id : 'absent'}`);
  await screen.findByText('cccccccc…:0');
  await view.user.keyboard('{Control>}k{/Control}');
  await screen.findByRole('option', { name: 'Open channel…' });
  expect(screen.queryByRole('option', { name: /^Close channel/ })).toBeNull();
});

it('retains the read-only reason on a disabled peer command', async () => {
  renderApp(`/nodes/${readOnlyNode.id}/peers?selected=${peer.pubkey}&palette=1`);
  const option = await screen.findByRole('option', { name: disconnect });
  expect(option).toHaveAttribute('aria-disabled', 'true');
  expect(option).toHaveTextContent(/read-only/i);
});
