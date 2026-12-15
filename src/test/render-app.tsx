import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { notifyManager } from '@tanstack/react-query';
import { createMemoryHistory } from '@tanstack/react-router';
import { onTestFinished } from 'vitest';
import { App } from '../app/App';
import { createApp } from '../app/create-app';

/** Renders the real app (router, query client, providers) at `path` against MSW handlers. */
export function renderApp(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const { queryClient, router } = createApp(history);
  onTestFinished(async () => {
    // RTL has unmounted the providers. Clearing the cache can't recall already queued updates.
    queryClient.clear();
    await new Promise<void>(resolve => notifyManager.schedule(resolve));
  });
  const user = userEvent.setup();
  const view = render(<App queryClient={queryClient} router={router} />);
  return { ...view, queryClient, router, history, user };
}
