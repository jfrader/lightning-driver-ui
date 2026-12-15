import { notifyManager } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderApp } from './render-app';

it('drains queued notifications and cancels unfinished reads before leaving the test', async ({ onTestFinished }) => {
  const notified = vi.fn();
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });

  // Finish hooks run in reverse order, so check after renderApp has disposed its client.
  onTestFinished(async () => {
    finish();
    await read;
    expect(notified).toHaveBeenCalledOnce();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });

  const { queryClient } = renderApp('/nodes/lnd-lab/payments');
  await screen.findByRole('heading', { name: 'Payments' });
  const read = queryClient.prefetchQuery({
    queryKey: ['late-read'],
    queryFn: async () => { await pending; return 'late'; },
  });
  notifyManager.schedule(notified);
  expect(notified).not.toHaveBeenCalled();
});
