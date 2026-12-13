import { base } from '@jfrader/tokens';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LOCAL_RETAINED_OPACITY } from '../config';
import { PendingRegion } from './PendingRegion';

describe('page pending region', () => {
  it('immediately marks only the body busy and makes outgoing controls inert', () => {
    render(<PendingRegion pending label="Loading payments…"><button>Old payment</button></PendingRegion>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading payments…');
    expect(screen.getByTestId('page-body')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Old payment').closest('[inert]')).not.toBeNull();
    expect(screen.getByTestId('page-cursor')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('page-cursor')).not.toHaveAttribute('tabindex');
  });

  it('keeps the same cursor and live channel through overlapping chunk and data work, then enters the result', () => {
    const view = (code: boolean, data: boolean) => <PendingRegion pending={code || data} label="Loading payments…"><button>Payment result</button></PendingRegion>;
    const { rerender } = render(view(true, false));
    const cursor = screen.getByTestId('page-cursor');
    const status = screen.getByRole('status');
    rerender(view(true, true));
    rerender(view(false, true));
    expect(screen.getByTestId('page-cursor')).toBe(cursor);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Loading payments…');
    rerender(view(false, false));
    expect(screen.getByTestId('page-cursor')).toBe(cursor);
    // Incoming controls are usable as soon as their prerequisites settle, not after motion ends.
    expect(screen.getByText('Payment result').closest('[inert]')).toBeNull();
    fireEvent(screen.getByText('Payment result').parentElement!, new Event('webkitAnimationEnd', { bubbles: true }));
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
    expect(screen.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByText('Payment result').closest('[inert]')).toBeNull();
  });
});

describe('local pending region', () => {
  it.each([false, null, undefined, '', 0])('retains a legitimately falsy settled snapshot (%s) rather than inventing an empty-region fallback', children => {
    const { rerender } = render(<PendingRegion mode="local" identity="a/list" pending={false} label="Loading payments…">{children}</PendingRegion>);
    rerender(<PendingRegion mode="local" identity="a/list" pending label="Loading payments…" />);
    expect(screen.queryByText('Loading payments…', { selector: 'p' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading payments…');
    expect(screen.getByTestId('local-region').querySelector('[data-retained="true"]')).not.toBeNull();
  });
  it('preserves the error colour while dimming a retained snapshot', ({ onTestFinished }) => {
    const style = document.createElement('style');
    style.textContent = `.payment-error { color: ${base.color.dangerText}; }`;
    document.head.prepend(style);
    onTestFinished(() => style.remove());
    const { rerender } = render(<PendingRegion mode="local" identity="a/list" pending={false} label="Loading payments…"><span className="payment-error">Payment failed</span></PendingRegion>);
    rerender(<PendingRegion mode="local" identity="a/list" pending label="Loading payments…" />);
    const error = screen.getByText('Payment failed');
    expect(error.closest('[data-retained="true"]')).toHaveStyle({ opacity: LOCAL_RETAINED_OPACITY });
    expect(error).toHaveStyle({ color: base.color.dangerText });
  });

  it('marks an empty load busy but keeps interactive polling silent and not busy', () => {
    const { rerender } = render(<PendingRegion mode="local" identity="a/balances" pending label="Loading balances…" />);
    expect(screen.getByText('Loading balances…', { selector: 'p' }).closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
    rerender(<PendingRegion mode="local" identity="a/balances" pending={false} refreshing label="Loading balances…"><button>View balances</button></PendingRegion>);
    const button = screen.getByRole('button', { name: 'View balances' });
    expect(button.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'false');
    expect(button.closest('[inert], [data-retained="true"]')).toBeNull();
    expect(button).toBeEnabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
  });
  it('retains a same-region snapshot inert and dimmed, scopes its announcement, then replaces it', () => {
    const view = (pending: boolean, text = 'Observed at noon') => <><a href="/nodes">Leave</a><PendingRegion mode="local" identity="node-a/payments" pending={pending} label="Loading payments…">{!pending && <button>{text}</button>}</PendingRegion></>;
    const { rerender } = render(view(false));
    rerender(view(true));
    const retained = screen.getByText('Observed at noon');
    expect(retained.closest('[inert]')).not.toBeNull();
    expect(retained.closest('[data-retained="true"]')).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Loading payments…');
    expect(screen.getByRole('status').closest('[aria-busy="true"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Leave' }).closest('[inert]')).toBeNull();
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
    rerender(view(false, 'Replacement observation'));
    expect(screen.queryByText('Observed at noon')).not.toBeInTheDocument();
    expect(screen.getByText('Replacement observation').closest('[inert]')).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it.each(['a/tower-two', 'b/tower-one'])('discards retained details when identity changes to %s', identity => {
    const { rerender } = render(<PendingRegion mode="local" identity="a/tower-one" pending={false} label="Loading tower…"><button>Old tower address</button></PendingRegion>);
    rerender(<PendingRegion mode="local" identity={identity} pending label="Loading tower…" />);
    expect(screen.queryByText('Old tower address')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading tower…');
    expect(screen.getByText('Loading tower…', { selector: 'p' })).toBeVisible();
    expect(screen.queryByTestId('page-cursor')).not.toBeInTheDocument();
  });

  it('ends local loading on error without a content fade or cursor', () => {
    const { rerender } = render(<PendingRegion mode="local" identity="a/list" pending label="Loading payments…" />);
    rerender(<PendingRegion mode="local" identity="a/list" pending={false} label="Loading payments…"><button>Retry payments</button></PendingRegion>);
    expect(screen.getByRole('button', { name: 'Retry payments' }).closest('[inert]')).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByTestId('local-region').querySelector('[aria-busy="true"]')).toBeNull();
  });
});
