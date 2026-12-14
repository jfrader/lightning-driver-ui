import { useState } from 'react';
import { Button, Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { feeEstimatesQueryOptions } from '../../api/node-queries';
import { wrappingControlText } from '../../components/control-styles';
import type { NodeSummary } from '../../api/types';
import { NODE_REFRESH_MS } from '../../config';
import { numberValue } from '../display/quantity';
import { useControlSize } from '../shell/use-shell-layout';
import { Observation } from './Observation';
import { Sparkline } from './Sparkline';

const TIERS = ['economy', 'normal', 'priority'] as const;
const UNIT = 'sat/vB';

export function FeeRates({ node }: { node: NodeSummary }) {
  const fees = useQuery({ ...feeEstimatesQueryOptions(node.id), refetchInterval: NODE_REFRESH_MS });
  const [selected, select] = useState<typeof TIERS[number]>('normal');
  const size = useControlSize();
  return (
    <Observation query={fees} name="fees">
      {data => (
        <>
          <Flex wrap gap="sm">
            {TIERS.map(tier => {
              const estimate = data[tier];
              return (
                <Button key={tier} size={size} sx={wrappingControlText(size)} variant={selected === tier ? 'outline' : 'ghost'}
                  aria-pressed={selected === tier} onClick={() => select(tier)}>
                  {tier} · {estimate ? `${numberValue(estimate.fee_rate_sat_vbyte)} ${UNIT}` : 'Not reported'}
                  {estimate?.target_blocks != null && ` · ${estimate.target_blocks} blocks`}
                </Button>
              );
            })}
          </Flex>
          {TIERS.map(tier => (
            <Sparkline key={tier} node={node} metric={tier} unit={UNIT} active={tier === selected}
              at={fees.isError || data.stale ? null : data[tier]?.estimated_at ?? null}
              value={data[tier]?.fee_rate_sat_vbyte ?? null} />
          ))}
        </>
      )}
    </Observation>
  );
}
