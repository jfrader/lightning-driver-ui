import { Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { fleetQueryOptions } from '../../api/node-queries';
import { Freshness } from '../../components/Freshness';
import { TextLink } from '../../components/TextLink';
import { OVERVIEW_SAMPLE_LIMIT } from '../../config';
import { numberValue } from '../display/quantity';
import { StateWord } from '../display/StateWord';
import { NODE_STATUS, syncLabel } from '../nodes/labels';
import { Observation } from './Observation';

export function FleetHealth() {
  const fleet = useQuery(fleetQueryOptions());
  return (
    <Flex direction="column" gap="sm">
      <Observation query={fleet} name="fleet">
        {({ items, next_cursor, truncated }) => (
          <Flex direction="column" gap="md">
            {!items.length && !next_cursor && !truncated && 'No nodes'}
            {(next_cursor || truncated || items.length > OVERVIEW_SAMPLE_LIMIT) && 'Partial fleet'}
            {[...items].sort((a, b) => a.id.localeCompare(b.id)).slice(0, OVERVIEW_SAMPLE_LIMIT).map(({ id, label, status }) => (
              <div key={id}>
                <TextLink to="/nodes/$nodeId" params={{ nodeId: id }}
                  title={`${id} · Checked ${status.checked_at} · Observed ${status.observed_at ?? 'Not reported'}`}>
                  {label}
                </TextLink>{' '}
                <StateWord state={NODE_STATUS[status.status]} />
                <div>Chain: {syncLabel(status.synced_to_chain)} · Graph: {syncLabel(status.synced_to_graph)}</div>
                <div>Block height: {numberValue(status.block_height)}</div>
                <Freshness observedAt={status.observed_at} stale={status.stale} />
              </div>
            ))}
          </Flex>
        )}
      </Observation>
      <TextLink to="/fleet">View fleet</TextLink>
    </Flex>
  );
}
