import { act, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { nodeKeys } from '../../api/node-queries';
import { setWideLayout } from '../../test/environment';
import { fixture } from '../../test/fixtures';
import { renderApp } from '../../test/render-app';
import { api, server } from '../../test/server';
import { markConfirmAnswered, markConfirmSent } from '../operations/confirming';

/** The registry page as it was before the node was first observed. */
function fleetBeforeObservation() {
  const node = fixture('node_lnd');
  const unobserved = { ...node, network: 'unknown', status: { ...node.status, status: 'unsupported' } };
  server.use(http.get(api('/nodes'), () => HttpResponse.json({ ...fixture('nodes_page'), items: [unobserved], next_cursor: null, truncated: false })));
}

describe('node chooser', () => {
  it('blocks a choice already open when a confirmation is sent', async () => {
    setWideLayout(true);
    const { user, queryClient, router } = renderApp('/nodes/lnd-lab/channels');
    const chooser = await screen.findByRole('combobox', { name: 'Node' });
    await user.click(chooser);
    const option = await screen.findByRole('option', { name: /CLN lab/ });
    const id = fixture('operation_review').id;
    act(() => markConfirmSent(queryClient, id));
    expect(chooser).toBeDisabled();
    if (option.isConnected) await user.click(option);
    expect(router.state.location.pathname).toBe('/nodes/lnd-lab/channels');
    expect(screen.getByText('Sending…')).toBeVisible();
    act(() => markConfirmAnswered(queryClient, id));
    expect(chooser).toBeEnabled();
  });

  it('falls back to the target overview when the collection is unavailable', async () => {
    setWideLayout(true);
    const bitcoin = fixture('node_bitcoin');
    server.use(
      http.get(api('/nodes'), () => HttpResponse.json({ ...fixture('nodes_page'), items: [bitcoin], next_cursor: null })),
      http.get(api(`/nodes/${bitcoin.id}`), () => HttpResponse.json(bitcoin)),
    );
    const { user, router } = renderApp('/nodes/lnd-lab/channels');
    await user.click(await screen.findByRole('combobox', { name: 'Node' }));
    await user.click(await screen.findByRole('option', { name: /Bitcoin Core lab/ }));
    await waitFor(() => expect(router.state.location.href).toBe(`/nodes/${bitcoin.id}`));
    expect(await screen.findByRole('heading', { name: bitcoin.label })).toBeVisible();
  });

  it.each([false, true])('shows the open node as its summary reads it, not the older fleet page (wide %s)', async (wide) => {
    setWideLayout(wide);
    fleetBeforeObservation();
    const view = renderApp('/nodes/lnd-lab');

    const chooser = await screen.findByRole('combobox', { name: 'Node' });
    await waitFor(() => expect(chooser).toHaveTextContent('LND lab · Regtest'));
    expect(chooser).not.toHaveTextContent(/Unknown network|unsupported/);
    expect(view.queryClient.getQueryData(nodeKeys.summary('lnd-lab'))).toMatchObject({ network: 'regtest' });
  });

  it('follows the summary when a later observation changes it', async () => {
    const view = renderApp('/nodes/lnd-lab');
    const chooser = await screen.findByRole('combobox', { name: 'Node' });
    await waitFor(() => expect(chooser).toHaveTextContent('LND lab · Regtest'));

    const node = fixture('node_lnd');
    server.use(http.get(api('/nodes/:nodeId'), () => HttpResponse.json({ ...node, status: { ...node.status, status: 'offline' } })));
    await view.queryClient.refetchQueries({ queryKey: nodeKeys.summary('lnd-lab') });

    await waitFor(() => expect(chooser).toHaveTextContent('LND lab · Regtest · offline'));
  });
});
