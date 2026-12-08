import { Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { watchtowerServerQueryOptions } from '../../api/monitoring';
import { Identifier } from '../display/Identifier';
import { DetailList } from '../../components/DetailList';
import { ErrorNotice } from '../../components/ErrorNotice';
import { Freshness } from '../../components/Freshness';
import { PagePending } from '../../components/page-pending';
import { PendingRegion } from '../../components/PendingRegion';
import { usePageQueryPending } from '../../components/page-pending-context';
import { Section } from '../../components/Section';
import { useCurrentNode } from '../nodes/use-current-node';

export function WatchtowerServerPage() {
  const node = useCurrentNode();
  const query = useQuery(watchtowerServerQueryOptions(node.id));
  usePageQueryPending(query, node.id);
  if (query.isPending) return <PagePending />;
  if (query.isError && !query.data) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;
  const info = query.data;
  const content = (
    <Flex direction="column" gap="lg">
      {query.isError && <ErrorNotice error={query.error} stale onRetry={() => void query.refetch()} />}
      <Section title="Identity">
        <DetailList
          items={[
            { label: 'Status', value: node.read_availability.watchtower_server.enabled ? 'Serving' : 'Not available' },
            { label: 'Public key', stacked: true, value: <Identifier value={info.pubkey} label="Public key" /> },
          ]}
        />
      </Section>
      <Section title="Listeners">
        {info.listeners.length ? (
          <DetailList items={info.listeners.map((value, index) => ({ label: `Listener ${index + 1}`, value }))} />
        ) : (
          <span>No listeners reported</span>
        )}
      </Section>
      <Section title="URIs">
        {info.uris.length ? (
          <Flex direction="column" gap="sm">
            {info.uris.map((uri) => (
              <Identifier key={uri} value={uri} label="URI" grouped={false} />
            ))}
          </Flex>
        ) : (
          <span>No URIs reported</span>
        )}
      </Section>
      <Freshness observedAt={info.observed_at} stale={info.stale} />
    </Flex>
  );
  return (
    <PendingRegion mode="local" identity={`${node.id}/watchtower-server`} pending={false} refreshing={query.isFetching} label="Loading watchtower server…">
      {content}
    </PendingRegion>
  );
}
