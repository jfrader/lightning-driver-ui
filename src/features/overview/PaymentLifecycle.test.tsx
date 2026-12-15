import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { ACTIVITY_LIMIT, PAGE_LIMIT } from '../../config';
import { fixture } from '../../test/fixtures';
import { operation } from '../../test/operation-journal';
import { withinSection } from '../../test/queries';
import { renderApp } from '../../test/render-app';
import { api, server, writableNode } from '../../test/server';

const root = `/nodes/${writableNode.id}`;

async function inspect(record: ReturnType<typeof operation>) {
  server.use(http.get(api(`${root}/operations/${record.id}`), () => HttpResponse.json(record)));
  renderApp(`${root}?review=${record.id}`);
  const widget = await withinSection('Payment lifecycle');
  const timeline = await widget.findByRole('list', { name: 'Operation timeline' });
  return { widget, timeline };
}

it('does not turn a review hash into authorization, dispatch or a node check', async () => {
  const { widget, timeline } = await inspect(operation('pay_invoice'));
  expect(widget.getByText(/Open the operation to review/)).toBeVisible();
  expect(within(timeline).getAllByText(/Not observed yet/)).toHaveLength(4);
  expect(timeline).not.toHaveTextContent('Paid');
});

it('keeps settlement distinct from the last update and omits unnecessary authorization', async () => {
  const record = operation('pay_invoice', 'succeeded', 'settled', true);
  record.authorization.status = 'not_required';
  record.updated_at = '2026-10-21T12:00:10Z';
  const { timeline } = await inspect(record);
  expect(timeline).not.toHaveTextContent('Authorization');
  expect(timeline).toHaveTextContent('Final outcome · Paid');
  expect(timeline).toHaveTextContent('Operation state · Time not recorded');
  expect(timeline.querySelectorAll(`time[datetime="${record.updated_at}"]`)).toHaveLength(1);
});

it('does not call a submitted result paid without settlement', async () => {
  const { widget, timeline } = await inspect(operation('pay_invoice', 'succeeded', 'submitted', true));
  expect(widget.getByText(/Settlement not reported/)).toBeVisible();
  expect(timeline).toHaveTextContent('Operation state · Not observed yet');
  expect(timeline).not.toHaveTextContent('Paid');
});

it.each([ACTIVITY_LIMIT, PAGE_LIMIT])('isolates a failed payments read with limit %i', async limit => {
  const page = fixture('payments_page');
  const hash = page.items[0].payment_hash;
  server.use(http.get(api(`${root}/payments`), ({ request }) =>
    new URL(request.url).searchParams.get('limit') === String(limit)
      ? HttpResponse.error() : HttpResponse.json({ ...page, node_id: writableNode.id, network: writableNode.network })));
  renderApp(`${root}?payment=${hash}`);
  const feed = await withinSection('Recent activity');
  const widget = await withinSection('Payment lifecycle');
  const feedFailed = limit === ACTIVITY_LIMIT;
  expect(await (feedFailed ? feed : widget).findByRole('button', { name: 'Try again' })).toBeVisible();
  expect(await (feedFailed ? widget : feed).findByRole('link', {
    name: feedFailed ? 'Payment details' : /Open payment/,
  })).toBeVisible();
  expect(widget.getByText(new RegExp(hash))).toBeVisible();
});
