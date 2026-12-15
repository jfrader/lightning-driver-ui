import { Button, Flex } from '@jfrader/ui';
import { useId } from 'react';
import { Freshness } from '../../components/Freshness';
import { Mono, Muted } from '../../components/text';
import { LocalPending } from '../../components/PendingRegion';
import { ErrorNotice } from '../../components/ErrorNotice';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { feeEstimatesQueryOptions } from '../../api/node-queries';
import type { AmountBounds, FeeEstimates } from '../../api/types';
import { ExactNumberField } from '../../components/ExactNumberField';
import { wrappingControlText } from '../../components/control-styles';
import { formatInteger, isWithin, parseWireDecimal } from '../../lib/money';
import { useControlSize } from '../shell/use-shell-layout';

const ESTIMATES = [
  { key: 'economy', label: 'Economy' },
  { key: 'normal', label: 'Normal' },
  { key: 'priority', label: 'Priority' },
] as const satisfies readonly { key: keyof FeeEstimates; label: string }[];

interface FeeRateFieldProps {
  value: string;
  onChange: (value: string) => void;
  bounds: AmountBounds;
  error?: string;
}

export function FeeRateField({ nodeId, ...props }: FeeRateFieldProps & { nodeId: string }) {
  const estimates = useQuery(feeEstimatesQueryOptions(nodeId));
  return <FeeRateInput {...props} estimates={estimates} />;
}

export function FeeRateInput({ estimates, value, onChange, bounds, error, normalDefault, hint }: FeeRateFieldProps & {
  estimates: UseQueryResult<FeeEstimates>;
  normalDefault?: FeeEstimates['normal'];
  hint?: string;
}) {
  const size = useControlSize();
  const ageId = useId();
  const { data } = estimates;
  const reported = ESTIMATES.flatMap(({ key, label }) => {
    const estimate = data?.[key];
    return estimate ? [{ key, label, estimate, allowed: isWithin(parseWireDecimal(estimate.fee_rate_sat_vbyte), bounds) }] : [];
  });
  return (
    <Flex direction="column" gap="sm">
      {estimates.isPending && <LocalPending label="Loading fee estimates…" />}
      {data && (
        <Flex id={ageId} wrap gap="sm" align="center">
          <Muted size="sm">Fee estimates</Muted>
          <Freshness observedAt={normalDefault?.estimated_at ?? data.observed_at} stale={data.stale || estimates.isError} />
          {!reported.length && <Muted size="sm">No fee estimates reported.</Muted>}
          {reported.some(({ allowed }) => !allowed) && <Muted size="sm">Outside this node's fee-rate limits: disabled.</Muted>}
        </Flex>
      )}
      {reported.length > 0 && (
        <Flex wrap gap="sm" align="center">
          {reported.map(({ key, label, estimate, allowed }) => {
            const blocks = estimate.target_blocks === null ? '' : ` · ~${formatInteger(BigInt(estimate.target_blocks))} blocks`;
            return (
              <Button
                key={key}
                aria-describedby={ageId}
                size={size}
                variant="outline"
                sx={wrappingControlText(size)}
                disabled={!allowed}
                title={allowed ? undefined : "Outside this node's fee-rate limits."}
                onClick={() => onChange(estimate.fee_rate_sat_vbyte)}
              >
                {label} <Mono>{estimate.fee_rate_sat_vbyte} sat/vB</Mono>{blocks}
              </Button>
            );
          })}
        </Flex>
      )}
      {estimates.isError && <ErrorNotice error={estimates.error} onRetry={() => void estimates.refetch()} stale={!!estimates.data} />}
      <ExactNumberField
        kind="whole"
        label="Fee rate (sat/vB)"
        value={value}
        onValueChange={onChange}
        description={`${hint ? `${hint} ` : ''}Allowed: ${bounds.min}–${bounds.max} sat/vB`}
        error={error}
        required={!normalDefault}
      />
    </Flex>
  );
}
