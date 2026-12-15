import { styled } from '@jfrader/ui';
import { REDUCED_MOTION_MEDIA } from '../config';
import { useChartColors } from '../features/appearance/appearance-context';
import type { SharePart } from '../components/ShareBar';
import { chartGeometry } from '../lib/ratio';

const Bar = styled.svg(({ theme }) => ({
  display: 'block',
  '& rect': {
    transitionProperty: 'x, width',
    transitionDuration: theme.motion.duration.base,
    transitionTimingFunction: theme.motion.easeStandard,
    [REDUCED_MOTION_MEDIA]: { transition: 'none' },
  },
}));

export default function ShareBarChart({ totalMsat, parts }: { totalMsat: bigint; parts: readonly SharePart[] }) {
  const colors = useChartColors();
  const percent = (value: bigint) => `${100 * chartGeometry(value) / chartGeometry(totalMsat)}%`;
  let offset = 0n;
  return (
    <Bar width="100%" height="100%" aria-hidden="true">
      {parts.map(({ id, msat, tone }) => {
        const x = percent(offset);
        offset += msat;
        return <rect key={id} x={x} width={percent(msat)} height="100%" fill={colors[tone]} stroke={colors.separator} />;
      })}
    </Bar>
  );
}
