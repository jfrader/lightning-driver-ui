import { useEffect, useState, type PointerEvent } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { styled } from '@jfrader/ui';
import type { NodeSummary } from '../../api/types';
import { DISPLAY_TIME_ZONE, TOUCH_TARGET } from '../../config';
import { useChartColors } from '../appearance/appearance-context';
import { formatDetailTime } from '../../lib/time';
import { numberValue } from '../display/quantity';
import { CHART_HEIGHT, CHART_WIDTH, observe, trendSegments, type Trend } from './trend';

const Plot = styled.svg(({ theme }) => ({
  display: 'block', width: '100%', height: theme.space[10], overflow: 'visible',
}));
const Scrubber = styled.input({ width: '100%', minBlockSize: TOUCH_TARGET, margin: 0 });
const Caption = styled.div({ overflowWrap: 'anywhere' });
const POINT_RADIUS = 2;
const when = (time: number) => formatDetailTime(new Date(time).toISOString());

export function Sparkline({ node, metric, at, value, unit, active = true }: {
  node: NodeSummary; metric: string; at: string | null; value: string | null; unit: string;
  active?: boolean;
}) {
  const client = useQueryClient();
  const colors = useChartColors();
  const revision = node.identity_revision;
  const { data } = useQuery<Trend>({
    queryKey: ['trend', node.id, metric], queryFn: skipToken, gcTime: Infinity,
  });
  useEffect(() => {
    client.setQueryData<Trend>(['trend', node.id, metric], old => observe(old, revision, at, value));
  }, [client, node.id, metric, revision, at, value]);
  const [selected, select] = useState<number>();
  if (!active) return null;
  const source = `Node: ${node.id}`;
  if (!data || data.revision !== revision || !data.points.length || value === null) return <Caption>{source}</Caption>;
  const points = data.points;
  const title = `${source} · Since open`;
  const start = when(points[0].at);
  if (points.length === 1) return <Caption>{title} · Collecting trend · {start} {DISPLAY_TIME_ZONE}</Caption>;
  const last = points.length - 1;
  const index = points.findIndex(point => point.at === selected);
  const point = points[index < 0 ? last : index];
  const reading = `${numberValue(point.value)} ${unit} · ${when(point.at)} ${DISPLAY_TIME_ZONE}`;
  function inspect(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const time = points[0].at + (event.clientX - box.left) / box.width * (points[last].at - points[0].at);
    select(points.reduce((a, b) => Math.abs(a.at - time) < Math.abs(b.at - time) ? a : b).at);
  }
  return (
    <Caption>
      {title} · {data.rolled && 'Retained window · '}{start} – {when(data.latest)} {DISPLAY_TIME_ZONE}
      <Plot aria-hidden="true" viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none"
        onPointerDown={inspect} onPointerMove={inspect}>
        {trendSegments(points).map(segment => (
          <g key={segment[0].at}>
            <polyline points={segment.map(({ x, y }) => `${x},${y}`).join(' ')}
              stroke={colors.primary} fill="none" vectorEffect="non-scaling-stroke" />
            {segment.filter(p => segment.length === 1 || p.at === point.at).map(p =>
              <circle key={p.at} cx={p.x} cy={p.y} r={POINT_RADIUS} fill={colors.primary} />)}
          </g>
        ))}
      </Plot>
      <label>
        {metric} · {reading}
        <Scrubber type="range" min={0} max={last} value={index < 0 ? last : index}
          aria-label={`${metric} · ${title}`} aria-valuetext={reading}
          onChange={event => select(points[event.target.valueAsNumber].at)} />
      </label>
    </Caption>
  );
}
