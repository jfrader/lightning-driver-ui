import { act } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { fleetQueryOptions } from '../../api/node-queries';
import { NODE_REFRESH_MS } from '../../config';
import { fixture } from '../../test/fixtures';
import { withinSection } from '../../test/queries';
import { renderApp } from '../../test/render-app';
import { api, server, writableNode } from '../../test/server';

const root = `/nodes/${writableNode.id}`;
const page = { ...fixture('nodes_page'), next_cursor: null };
const node = (id: string, status: string) => ({
  ...writableNode, id, label: id, status: { ...writableNode.status, node_id: id, status },
});

it('bounds the stable sample by ID but includes exceptions outside it in loaded counts', async () => {
  const items = ['connecting', 'auth_error', 'config_error', 'unsupported', 'identity_mismatch', 'offline']
    .map(status => node(status.replace('_', '-'), status)).reverse();
  server.use(http.get(api('/nodes'), () => HttpResponse.json({ ...page, items })));
  renderApp(root);
  const fleet = await withinSection('Fleet health');
  expect(await fleet.findByText(/Partial fleet · Showing 5 of 6 loaded · Needs attention: 6 loaded/)).toBeVisible();
  expect(fleet.getAllByRole('link').map(link => link.textContent)).toEqual([
    'auth-error', 'config-error', 'connecting', 'identity-mismatch', 'offline', 'View fleet',
  ]);
  for (const label of ['Credentials rejected', 'Configuration error', 'Connecting', 'Identity mismatch', 'Offline']) {
    expect(fleet.getByText(label)).toBeVisible();
  }
});

it('does not promote missing, old or explicitly stale observations to online', async () => {
  const items = [null, page.items[0].status.observed_at, page.observed_at].map((observed_at, i) => {
    const item = node(`node-${i}`, 'online');
    return { ...item, status: { ...item.status, observed_at, stale: i === 2 } };
  });
  server.use(http.get(api('/nodes'), () => HttpResponse.json({
    ...page, items: [...items, node('other', 'unsupported')], truncated: true,
  })));
  renderApp(root);
  const fleet = await withinSection('Fleet health');
  expect(await fleet.findByText(/Results truncated/)).toBeVisible();
  expect(fleet.getByText('Unsupported node')).toBeVisible();
  expect(fleet.getByText('Unknown')).toHaveAttribute('data-app-status', 'unknown');
  expect(fleet.getByText('Never observed')).toBeVisible();
  expect(fleet.getAllByText('Stale')).toHaveLength(2);
  expect(fleet.queryByText('Online')).toBeNull();
});

it('expires a cached online result after missed polls even without a request error', async () => {
  server.use(http.get(api('/nodes'), () => HttpResponse.json({ ...page, items: [writableNode] })));
  const { queryClient } = renderApp(root);
  const fleet = await withinSection('Fleet health');
  expect(await fleet.findByText('Online')).toBeVisible();
  await act(() => {
    queryClient.setQueryData(fleetQueryOptions().queryKey, current => current, {
      updatedAt: Date.now() - 2 * NODE_REFRESH_MS,
    });
  });
  expect(await fleet.findByText('Stale')).toBeVisible();
  expect(fleet.queryByText('Online')).toBeNull();
});

it('retains evidence without a success marker on stale pages and refresh failures, then recovers', async () => {
  let stale = true;
  server.use(http.get(api('/nodes'), () => HttpResponse.json({ ...page, stale, items: [writableNode] })));
  const { queryClient, user } = renderApp(root);
  const fleet = await withinSection('Fleet health');
  const link = await fleet.findByRole('link', { name: writableNode.label });
  expect(fleet.queryByText('Online')).toBeNull();
  stale = false;
  const refresh = () => queryClient.refetchQueries({ queryKey: fleetQueryOptions().queryKey });
  await act(refresh);
  expect(await fleet.findByText('Online')).toHaveAttribute('data-app-status', 'success');
  server.use(http.get(api('/nodes'), () => HttpResponse.error(), { once: true }));
  await act(refresh);
  expect(await fleet.findByText(/Showing last successful read/)).toBeVisible();
  expect(link).toBeVisible();
  expect(fleet.queryByText('Online')).toBeNull();
  await user.click(fleet.getByRole('button', { name: 'Try again' }));
  expect(await fleet.findByText('Online')).toBeVisible();
});
