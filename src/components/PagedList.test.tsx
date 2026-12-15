import { ThemeProvider } from '@jfrader/ui';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { fixture } from '../test/fixtures';
import { PagedList } from './PagedList';

it('blocks both pager actions during external navigation, not during background refresh', () => {
  const client = new QueryClient();
  const onCursor = vi.fn();
  const page = { ...fixture('payments_page'), network: null, items: [], next_cursor: 'third' };
  client.setQueryData(['second'], page);
  function List({ cursor }: { cursor: string }) {
    const query = useQuery({ queryKey: [cursor], queryFn: () => new Promise<typeof page>(() => {}) });
    return (
      <PagedList identity="payments" caption="Payments" query={query} cursor={cursor} onCursor={onCursor}
        columns={[]} getRowId={() => ''} emptyTitle="No payments" />
    );
  }
  const view = (cursor: string) => (
    <QueryClientProvider client={client}>
      <ThemeProvider><List cursor={cursor} /></ThemeProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(view('second'));
  const first = screen.getByRole('button', { name: 'First page' });
  const next = screen.getByRole('button', { name: 'Next page' });
  expect(next.closest('[aria-busy="true"]')).not.toBeNull();
  expect(next).toBeEnabled();
  rerender(view('third'));
  expect(screen.getByRole('status')).toHaveTextContent('Loading payments…');
  for (const control of [first, next]) {
    expect(control).toBeInTheDocument();
    expect(control).toBeDisabled();
    expect(control).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(control);
  }
  expect(onCursor).not.toHaveBeenCalled();
  rerender(view('second'));
  fireEvent.click(next);
  expect(onCursor).toHaveBeenCalledWith('third');
});
