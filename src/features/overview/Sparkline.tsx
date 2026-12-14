import { useEffect, useState } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { styled } from '@jfrader/ui';
import type { NodeSummary } from '../../api/types';
import { TOUCH_TARGET } from '../../config';
import { useChartColors } from '../appearance/appearance-context';
import { formatDateTime } from '../../lib/time';
import { numberValue } from '../display/quantity';
import { CHART_HEIGHT, CHART_WIDTH, observe, trendSegments, type Trend } from './trend';

const Plot = styled.svg(({ theme }) => ({
  display: 'block', width: '100%', height: theme.space[10], overflow: 'visible',
}));
const Scrubber = styled.input({ width: '100%', minBlockSize: TOUCH_TARGET, margin: 0 });
const POINT_RADIUS = 2;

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
  if (!active || !data || data.revision !== revision || !data.points.length || !value) return null;
  const points = data.points;
  if (points.length === 1) return <>Since open · Collecting trend</>;
  const last = points.length - 1;
  const index = points.findIndex(point => point.at === selected);
  const point = points[index < 0 ? last : index];
  const when = (time: number) => formatDateTime(new Date(time).toISOString());
  return (
    <div>
      {data.rolled ? 'Retained window · since open' : 'Since open'} · {when(points[0].at)} – {when(points[last].at)}
      <Plot aria-hidden="true" viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} preserveAspectRatio="none"
        onPointerMove={event => {
          const box = event.currentTarget.getBoundingClientRect();
          const time = points[0].at + (event.clientX - box.left) / box.width * (points[last].at - points[0].at);
          select(points.reduce((a, b) => Math.abs(a.at - time) < Math.abs(b.at - time) ? a : b).at);
        }}>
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
        {metric} · {numberValue(point.value)} {unit} · {when(point.at)}
        <Scrubber type="range" min={0} max={last} value={index < 0 ? last : index}
          onChange={event => select(points[event.target.valueAsNumber].at)} />
      </label>
    </div>
  );
}
