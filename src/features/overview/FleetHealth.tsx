import { Flex, styled } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { fleetQueryOptions } from '../../api/node-queries';
import type { NodeStatus } from '../../api/types';
import { TextLink } from '../../components/TextLink';
import { UtcTime } from '../../components/UtcTime';
import { NODE_REFRESH_MS, OVERVIEW_SAMPLE_LIMIT } from '../../config';
import { formatInteger } from '../../lib/money';
import { useNow } from '../../lib/use-now';
import { numberValue } from '../display/quantity';
import { Stale, StateWord } from '../display/StateWord';
import { NODE_STATUS, syncLabel } from '../nodes/labels';
import { Observation } from './Observation';

const Row = styled.div(({ theme }) => ({
  fontSize: theme.textSize.sm,
  '& small': { color: theme.color.textMuted },
  '&:not(:hover, :focus-within) small': { display: 'none' },
}));

function health(status: NodeStatus, snapshot: number, retained: boolean) {
  const checked = Math.max(snapshot, Date.parse(status.checked_at));
  const outdated = retained || status.stale ||
    (status.observed_at !== null && checked - Date.parse(status.observed_at) > NODE_REFRESH_MS);
  const online = status.status === 'online';
  const attention = outdated || !online || !status.observed_at ||
    status.synced_to_chain === false || status.synced_to_graph === false;
  return { outdated, attention };
}

export function FleetHealth() {
  const fleet = useQuery(fleetQueryOptions());
  const now = useNow();
  const missedPolls = Math.floor((now - fleet.dataUpdatedAt) / NODE_REFRESH_MS);
  const expired = fleet.isError || missedPolls >= 2;
  return (
    <Flex direction="column" gap="sm">
      <Observation query={fleet} name="fleet">
        {({ items, next_cursor, truncated, observed_at, stale }) => {
          const incomplete = next_cursor !== null || truncated;
          if (!items.length && !incomplete) return <div>No nodes</div>;
          const snapshot = Date.parse(observed_at);
          const loaded = items.map(node => ({
            ...node, ...health(node.status, snapshot, expired || stale),
          }));
          const attention = loaded.filter(node => node.attention).length;
          const rows = loaded.sort((a, b) => a.id.localeCompare(b.id)).slice(0, OVERVIEW_SAMPLE_LIMIT);
          return <Flex direction="column" gap="sm">
            <div>
              {(incomplete || rows.length < loaded.length) && 'Partial fleet · '}
              Showing {formatInteger(BigInt(rows.length))} of {formatInteger(BigInt(loaded.length))} loaded
              {next_cursor !== null && ' · More pages'}
              {truncated && ' · Results truncated'}
              {!!attention && ` · Needs attention: ${formatInteger(BigInt(attention))} loaded`}
            </div>
            {rows.map(({ id, label, status, outdated }) => (
              <Row key={id}>
                <TextLink to="/nodes/$nodeId" params={{ nodeId: id }}>{label}</TextLink>{' '}
                {outdated && <Stale />}{' '}
                {status.status !== 'online' && <StateWord state={NODE_STATUS[status.status]} />}
                {status.status === 'online' && !outdated &&
                  <StateWord state={status.observed_at ? NODE_STATUS.online : { tone: 'unknown', label: 'Unknown' }} />}
                <div>Chain: {syncLabel(status.synced_to_chain)} · Graph: {syncLabel(status.synced_to_graph)}</div>
                <div>Block height: {numberValue(status.block_height)}</div>
                <div>{status.observed_at ? <>Observed <UtcTime value={status.observed_at} now={now} /></> : 'Never observed'}</div>
                <small>{id} · Checked <UtcTime value={status.checked_at} /></small>
              </Row>
            ))}
          </Flex>;
        }}
      </Observation>
      <TextLink to="/fleet">View fleet</TextLink>
    </Flex>
  );
}
