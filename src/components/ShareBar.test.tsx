import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ShareBar } from './ShareBar';

it.each([
  { total: 0n, amount: 0n },
  { total: 9_007_199_254_740_992n, amount: 9_007_199_254_740_993n },
  { total: 9_007_199_254_740_993n, amount: 9_007_199_254_740_992n },
])('omits a zero or unreconciled bar ($amount of $total) before float conversion', ({ total, amount }) => {
  render(<ShareBar label="Composition" summary="Local" totalMsat={total}
    parts={[{ id: 'local', tone: 'primary', msat: amount }]} />);
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
