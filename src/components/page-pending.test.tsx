import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PagePendingBoundary } from './page-pending';
import { usePageQueryPending } from './page-pending-context';

function QueryBody({ pending, data, local = false }: { pending: boolean; data?: string; local?: boolean }) {
  return local ? <p>Local loading</p> : <PageQuery pending={pending} data={data} />;
}
function PageQuery({ pending, data, identity = 'node-a' }: { pending: boolean; data?: string; identity?: string }) {
  usePageQueryPending({ isPending: pending, data }, identity);
  return <p>{pending ? 'Data loading' : data ?? 'Failed. Retry'}</p>;
}
function finish() {
  fireEvent(screen.getByTestId('page-body').firstElementChild!, new Event('webkitAnimationEnd', { bubbles: true }));
}

describe('page adapters', () => {
  it('hands route code to blocking data without replacing the cursor or repeating the announcement', () => {
    const view = (code: boolean) => <PagePendingBoundary pageKey="payments" pending={code} label="Loading payments…">
      {!code && <QueryBody pending />}
    </PagePendingBoundary>;
    const { rerender } = render(view(true));
    const cursor = screen.getByTestId('page-cursor');
    const status = screen.getByRole('status');
    const announcements: string[] = [];
    const observer = new MutationObserver(() => announcements.push(status.textContent ?? ''));
    observer.observe(status, { childList: true, subtree: true, characterData: true });
    rerender(view(false));
    expect(screen.getByTestId('page-cursor')).toBe(cursor);
    expect(status).toHaveTextContent('Loading payments…');
    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
  });

  it('exits on error, reenters on retry, and treats later snapshots as local after success', () => {
    const view = (pending: boolean, data?: string) => <PagePendingBoundary pageKey="payments" pending={false} label="Loading payments…">
      <QueryBody pending={pending} data={data} />
    </PagePendingBoundary>;
    const { rerender } = render(view(true));
    expect(screen.getByTestId('page-body')).toHaveAttribute('aria-busy', 'true');
    rerender(view(false));
    finish();
    expect(screen.getByText('Failed. Retry')).toBeVisible();
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
    rerender(view(true));
    expect(screen.getByTestId('page-cursor')).toBeInTheDocument();
    rerender(view(false, 'Payment A'));
    finish();
    rerender(view(true));
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
  });

  it('cancels an old page prerequisite and never promotes a local region to page loading', () => {
    const { rerender } = render(<PagePendingBoundary pageKey="payments" pending={false} label="Loading payments…"><QueryBody pending /></PagePendingBoundary>);
    rerender(<PagePendingBoundary pageKey="invoices" pending label="Loading invoices…"><QueryBody key="new" pending local /></PagePendingBoundary>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading invoices…');
    rerender(<PagePendingBoundary pageKey="invoices" pending={false} label="Loading invoices…"><QueryBody key="new" pending local /></PagePendingBoundary>);
    finish();
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
    expect(screen.getByText('Local loading')).toBeVisible();
  });

  it('blocks again for a different node even when the page component is reused', () => {
    const { rerender } = render(<PagePendingBoundary pageKey="node-a/payments" pending={false} label="Loading payments…"><PageQuery pending={false} data="Payment A" /></PagePendingBoundary>);
    rerender(<PagePendingBoundary pageKey="node-b/payments" pending={false} label="Loading payments…"><PageQuery identity="node-b" pending /></PagePendingBoundary>);
    expect(screen.getByTestId('page-cursor')).toBeInTheDocument();
  });
});
