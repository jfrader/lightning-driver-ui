import { describe, expect, it } from 'vitest';
import { NODE_REFRESH_MS, TREND_LIMIT } from '../../config';
import { observe, trendSegments, type Trend } from './trend';

const time = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * NODE_REFRESH_MS).toISOString();

describe('observed session trends', () => {
  it('does not invent points for missing, duplicate or older measurements', () => {
    const first = observe(undefined, 'binding', time(1), '0');
    expect(first.points.map(point => point.value)).toEqual(['0']);
    expect(trendSegments(first.points)).toEqual([]);
    expect(observe(first, 'binding', time(1), '7')).toBe(first);
    expect(observe(first, 'binding', time(0), '2')).toBe(first);
    expect(observe(first, 'binding', null, '1')).toBe(first);
    expect(observe(first, 'binding', time(2), null)).toBe(first);
    const unbound = observe(first, null, time(2), '2');
    expect(unbound.points).toEqual([]);
    expect(observe(unbound, 'replacement', time(1), '0').points).toEqual([]);
    expect(observe(first, 'replacement', time(1), '0').points).toEqual([]);
    expect(observe(first, 'replacement', time(2), '2').points.map(point => point.value)).toEqual(['2']);
  });

  it('retains the latest sixty observations and breaks the line after a gap', () => {
    let trend: Trend | undefined;
    for (let i = 0; i <= TREND_LIMIT; i++) trend = observe(trend, 'binding', time(i), String(i));
    expect(trend?.points).toHaveLength(60);
    expect(trend?.points[0].value).toBe('1');
    expect(trend?.rolled).toBe(true);
    const resumed = observe(trend, 'binding', time(TREND_LIMIT + 3), '8');
    expect(trendSegments(resumed.points).map(segment => segment.length)).toEqual([59, 1]);
  });
});
