import { NODE_REFRESH_MS, TREND_LIMIT } from '../../config';

export interface Sample {
  at: number;
  value: string;
}

export interface Trend {
  revision: string | null;
  points: Sample[];
  rolled: boolean;
  since?: number;
}

export function observe(previous: Trend | undefined, revision: string | null, at: string | null, value: string | null): Trend {
  const trend: Trend = previous?.revision === revision ? previous : {
    revision, points: [], rolled: false, since: previous?.points.at(-1)?.at,
  };
  const time = Date.parse(at ?? '');
  if (!revision || !Number.isFinite(time) || value === null || time <= (trend.points.at(-1)?.at ?? trend.since ?? -Infinity)) return trend;
  const points = [...trend.points, { at: time, value }];
  return { revision, points: points.slice(-TREND_LIMIT), rolled: trend.rolled || points.length > TREND_LIMIT };
}

const MAX_INTERVAL = NODE_REFRESH_MS * 1.5;
export const CHART_WIDTH = 300;
export const CHART_HEIGHT = 40;

export function trendSegments(points: Sample[]) {
  if (points.length < 2) return [];
  const values = points.map(point => Number(point.value));
  const low = Math.min(...values);
  const range = Math.max(...values) - low;
  const duration = points[points.length - 1].at - points[0].at;
  const segments: { x: number; y: number; at: number }[][] = [];
  points.forEach(({ at }, index) => {
    if (!index || at - points[index - 1].at > MAX_INTERVAL) segments.push([]);
    const x = CHART_WIDTH * (at - points[0].at) / duration;
    const y = CHART_HEIGHT * (range ? 1 - (values[index] - low) / range : 0.5);
    segments[segments.length - 1].push({ x, y, at });
  });
  return segments;
}
