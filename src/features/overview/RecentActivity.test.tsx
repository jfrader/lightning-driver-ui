import { act, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { nodeQueryOptions } from '../../api/node-queries';
import { ACTIVITY_LIMIT } from '../../config';
import { formatDateTime, formatDetailTime } from '../../lib/time';
import { fixture } from '../../test/fixtures';
import { withinSection } from '../../test/queries';
import { renderApp } from '../../test/render-app';
import { api, server, writableNode } from '../../test/server';
import { recentPayments } from './activity';

const root = `/nodes/${writableNode.id}`;
const page = fixture('payments_page');
const payment = page.items[0];
const hash = (index: number) => index.toString(16).padStart(64, '0');

it('keeps successful sources through a pending, failed and retried first page', async () => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const requests: string[] = [];
  server.use(http.get(api(`${root}/invoices`), async ({ request }) => {
    requests.push(new URL(request.url).search);
    await pending;
    return requests.length === 1 ? HttpResponse.error() : HttpResponse.json(fixture('invoices_page'));
  }));
  const { user } = renderApp(root);
  const region = await withinSection('Recent activity');
  const link = await region.findByRole('link', { name: /Open payment/ });
  await waitFor(() => expect(requests).toEqual([`?limit=${ACTIVITY_LIMIT}`]));
  expect(region.getByText(/Partial activity/)).toBeVisible();
  release();
  const retry = await region.findByRole('button', { name: 'Try again' });
  expect(region.getByText(/Partial activity/)).toBeVisible();
  expect(link).toBeVisible();
  await user.click(retry);
  expect(await region.findByRole('link', { name: 'Invoice created' })).toBeVisible();
  await waitFor(() => expect(region.queryByText(/Partial activity/)).toBeNull());
  expect(requests).toEqual(Array(2).fill(`?limit=${ACTIVITY_LIMIT}`));
  expect(link).toBeVisible();
});

it('bounds each source before merging, orders ties by source and ID, and labels incomplete pages', async () => {
  const invoices = fixture('invoices_page');
  const items = Array.from({ length: ACTIVITY_LIMIT + 1 }, (_, i) => ({
    ...payment, payment_hash: hash(ACTIVITY_LIMIT - i),
  }));
  server.use(
    http.get(api(`${root}/payments`), () => HttpResponse.json({ ...page, items })),
    http.get(api(`${root}/invoices`), () => HttpResponse.json({
      ...invoices, truncated: true, items: [{ ...invoices.items[0], created_at: payment.completed_at }],
    })),
    http.get(api(`${root}/transactions`), () => HttpResponse.json({
      ...fixture('transactions_page'), next_cursor: 'older',
    })),
  );
  renderApp(root);
  const region = await withinSection('Recent activity');
  await region.findByText(/^Occurred /);
  await region.findByText('Invoice created');
  await region.findByRole('link', { name: new RegExp(hash(1)) });
  const rows = region.getAllByRole('listitem');
  expect(rows).toHaveLength(ACTIVITY_LIMIT);
  expect(rows[0]).toHaveTextContent('On-chain transaction');
  expect(rows[1]).toHaveTextContent('Invoice created');
  expect(rows[2]).toHaveTextContent(hash(1));
  expect(region.getByText(/Ties by source, then ID/)).toBeVisible();
  for (const label of ['payments', 'invoices', 'on-chain']) {
    expect(region.getByRole('link', { name: `All ${label}` }).parentElement).toHaveTextContent('Limited sample');
  }
});

it('retains the focused payment with its label and localized times until the reader accepts the new sample', async () => {
  const { queryClient, user } = renderApp(root);
  const region = await withinSection('Recent activity');
  await region.findByText(/^Occurred /);
  await region.findByText('Invoice created');
  const feed = within(region.getByRole('list'));
  const link = await feed.findByRole('link', { name: /Open payment/ });
  act(() => link.focus());
  act(() => {
    queryClient.setQueryData(recentPayments(writableNode.id).queryKey, current => current && ({
      ...current, items: [{ ...current.items[0], payment_hash: hash(1) }],
    }));
  });
  const accept = await region.findByRole('button', { name: 'New activity' });
  expect(link).toHaveFocus();
  const [transaction, retained] = feed.getAllByRole('listitem');
  expect(transaction).toHaveTextContent(/^On-chain transaction/);
  expect(retained).toHaveTextContent(/^Payment completed/);
  expect(retained).toHaveTextContent('Succeeded');
  expect(retained).toHaveTextContent('2,500 sat');
  expect(retained).not.toHaveTextContent(payment.completed_at);
  expect(retained).toHaveTextContent(String(formatDateTime(payment.completed_at)));
  expect(retained).toHaveTextContent(String(formatDetailTime(payment.completed_at)));
  const identifier = within(retained).getByText(payment.payment_hash);
  expect(identifier.closest('small')).toHaveTextContent(`ID ${payment.payment_hash}`);
  expect(identifier.closest('small')).not.toHaveStyle({ position: 'absolute' });
  expect(feed.queryByText(new RegExp(hash(1)))).toBeNull();
  await user.click(accept);
  expect(feed.getByRole('link', { name: new RegExp(hash(1)) })).toBeVisible();
  expect(link).not.toBeInTheDocument();
});

it('drops even focused rows when their source becomes unavailable for this node', async () => {
  const { queryClient } = renderApp(root);
  const region = await withinSection('Recent activity');
  const link = await region.findByRole('link', { name: /Open payment/ });
  act(() => link.focus());
  act(() => {
    queryClient.setQueryData(nodeQueryOptions(writableNode.id).queryKey, node => node && ({
      ...node,
      read_availability: {
        ...node.read_availability,
        payments: { enabled: false, reason: 'permission_denied' } as const,
      },
    }));
  });
  await waitFor(() => expect(link).not.toBeInTheDocument());
  expect(region.queryByRole('link', { name: 'All payments' })).toBeNull();
  expect(await region.findByText('Invoice created')).toBeVisible();
});
