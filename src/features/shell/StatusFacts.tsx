import { styled } from '@jfrader/ui';
import { Stale, StateWord } from '../display/StateWord';
import { Mono } from '../../components/text';
import type { NodeSummary } from '../../api/types';
import { formatInteger, parseWireDecimal } from '../../lib/money';
import { formatAge, formatClockTime } from '../../lib/time';
import { useNow } from '../../lib/use-now';
import { NODE_STATUS, accessLabel } from '../nodes/labels';

const List = styled.ul(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  rowGap: theme.space[1],
  columnGap: theme.space[3],
  margin: 0,
  padding: 0,
  listStyle: 'none',
  fontSize: theme.textSize.sm,
  color: theme.color.text,
  minInlineSize: 0,
}));

const Fact = styled.li(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.space[1],
  whiteSpace: 'nowrap',
  '&:last-child': { color: theme.color.textMuted },
}));

interface StatusFactsProps {
  node: NodeSummary;
  compact: boolean;
}

export function StatusFacts({ node, compact }: StatusFactsProps) {
  const { status } = node;
  return (
    <List aria-label="Node status">
      <Fact>{accessLabel(node)}</Fact>
      <Fact>
        <StateWord state={NODE_STATUS[status.status]} />
      </Fact>
      <Fact>
        {status.block_height === null ? (
          'Block not reported'
        ) : (
          <>
            Block <Mono>{formatInteger(parseWireDecimal(status.block_height))}</Mono>
          </>
        )}
      </Fact>
      <ObservedFact observedAt={status.observed_at} stale={status.stale} compact={compact} />
    </List>
  );
}

/** Registry freshness for screens not bound to a node (Fleet). */
export function RegistryFacts({ observedAt, stale }: { observedAt: string | null; stale: boolean }) {
  return (
    <List aria-label="Registry status">
      <ObservedFact observedAt={observedAt} stale={stale} compact={false} />
    </List>
  );
}

interface ObservedFactProps {
  observedAt: string | null;
  stale: boolean;
  compact: boolean;
}

/** Observation time (UTC) and age from one `now`; `Stale` when it is a cached observation. */
function ObservedFact({ observedAt, stale, compact }: ObservedFactProps) {
  const now = useNow();
  const clock = observedAt === null ? null : formatClockTime(observedAt);
  const age = observedAt === null ? null : formatAge(observedAt, now);
  return (
    <Fact>
      {stale && <Stale />}
      {clock && age ? (
        <span>
          Observed{' '}
          {compact ? (
            <Mono>{age}</Mono>
          ) : (
            <>
              <Mono>{clock}</Mono> UTC {age}
            </>
          )}
        </span>
      ) : (
        'Never observed'
      )}
    </Fact>
  );
}
