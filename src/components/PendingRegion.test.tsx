import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
