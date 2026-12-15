import { Suspense, lazy } from 'react';
import { styled } from '@jfrader/ui';
import { SHARE_BAR_HEIGHT } from '../config';
import type { ChartTone } from '../features/appearance/appearance-context';

const ShareBarChart = lazy(() => import('../charts/ShareBarChart'));

const Frame = styled.div<{ barHeight: number }>(({ barHeight }) => ({ inlineSize: '100%', blockSize: barHeight, minInlineSize: 0 }));

export interface SharePart {
  id: string;
  msat: bigint;
  tone: ChartTone;
}

interface ShareBarProps {
  /** Accessible name and text summary of every value; the chart is never the only carrier. */
  label: string;
  summary: string;
  totalMsat: bigint;
  parts: readonly SharePart[];
  size?: keyof typeof SHARE_BAR_HEIGHT;
}

/**
 * Stacked composition bar over an explicit total. The frame reserves its height before the chart
 * chunk loads, so nothing shifts; it is one image whose name carries the numbers printed beside it.
 */
export function ShareBar({ label, summary, totalMsat, parts, size = 'inline' }: ShareBarProps) {
  if (totalMsat <= 0n || parts.reduce((sum, part) => sum + part.msat, 0n) !== totalMsat) return null;
  const height = SHARE_BAR_HEIGHT[size];
  return (
    <Frame barHeight={height} role="img" aria-label={`${label}: ${summary}`}>
      <Suspense fallback={null}>
        <ShareBarChart totalMsat={totalMsat} parts={parts} />
      </Suspense>
    </Frame>
  );
}
