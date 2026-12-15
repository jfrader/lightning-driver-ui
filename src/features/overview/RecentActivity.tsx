import { useState } from 'react';
import { Button, Flex, styled } from '@jfrader/ui';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { invoicesQueryOptions, operationsQueryOptions, transactionsQueryOptions } from '../../api/node-queries';
import type { NodeSummary, PageMeta } from '../../api/types';
import { TextLink } from '../../components/TextLink';
import { ACTIVITY_LIMIT, NODE_REFRESH_MS } from '../../config';
import { publicPolicyQueryOptions } from '../auth/queries';
import { NODE_DESTINATIONS, surfacesFor } from '../shell/nav-model';
import { activity, activityPage, recentPayments, type Entry } from './activity';
import { ActivityRow } from './ActivityRow';
import { Observation } from './Observation';

const Feed = styled.ul({ listStyle: 'none', margin: 0, padding: 0 });
const Source = styled.div(({ theme }) => ({
  fontSize: theme.textSize.sm,
}));

function sample<T>({ isEnabled, data }: { isEnabled: boolean; data?: { items: T[] } }) {
  return isEnabled && data ? data.items.slice(0, ACTIVITY_LIMIT) : [];
}

function limited(data: PageMeta & { items: unknown[] }) {
  return data.truncated || data.next_cursor !== null || data.items.length >= ACTIVITY_LIMIT;
}

export function RecentActivity({ node }: { node: NodeSummary }) {
  const nodeId = node.id;
  const surfaces = surfacesFor(node);
  return <NodeActivity key={`${nodeId}/${surfaces.join('/')}`} nodeId={nodeId} surfaces={surfaces} />;
}

function NodeActivity({ nodeId, surfaces }: { nodeId: string; surfaces: ReturnType<typeof surfacesFor> }) {
  const policy = useSuspenseQuery(publicPolicyQueryOptions).data;
  const operations = useQuery({
    ...operationsQueryOptions(nodeId, {}, activityPage), enabled: surfaces.includes('operations'),
    refetchInterval: policy.operation_poll_seconds * 1000,
  });
  const payments = useQuery({
    ...recentPayments(nodeId), enabled: surfaces.includes('payments'), refetchInterval: NODE_REFRESH_MS,
  });
  const invoices = useQuery({
    ...invoicesQueryOptions(nodeId, {}, activityPage), enabled: surfaces.includes('invoices'), refetchInterval: NODE_REFRESH_MS,
  });
  const transactions = useQuery({
    ...transactionsQueryOptions(nodeId, {}, activityPage), enabled: surfaces.includes('onchain'), refetchInterval: NODE_REFRESH_MS,
  });
  const sources = ([
    ['operations', operations], ['payments', payments], ['invoices', invoices], ['onchain', transactions],
  ] as const).filter(([, query]) => query.isEnabled);
  const entries = activity({
    operations: sample(operations),
    payments: sample(payments),
    invoices: sample(invoices),
    transactions: sample(transactions),
  });
  const [reading, setReading] = useState<Entry[]>();
  const visible = entries.slice(0, ACTIVITY_LIMIT);
  const changed = reading && (reading.length !== visible.length ||
    visible.some((entry, i) => entry.key !== reading[i].key));
  const rows = changed ? reading.map(row => entries.find(entry => entry.key === row.key) ?? row) : visible;
  const partial = entries.length > ACTIVITY_LIMIT || sources.some(([, query]) =>
    !query.isSuccess || query.data.stale || limited(query.data));
  return (
    <Flex direction="column" gap="sm">
      {sources.length === 0 ? 'Activity unavailable' : !rows.length && !partial && 'No recent activity'}
      <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(undefined); }}>
        <Feed aria-label="Recent activity" onFocus={() => setReading(current => current ?? visible)}>
          {rows.map(entry => <ActivityRow key={entry.key} entry={entry} nodeId={nodeId} />)}
        </Feed>
        {changed && <Button onClick={() => setReading(undefined)}>New activity</Button>}
      </div>
      {!!sources.length && <small>
        {(partial || changed) && 'Partial activity · '}Up to {ACTIVITY_LIMIT} entries · {ACTIVITY_LIMIT} per source
        {rows.length > 1 && ' · Newest dated first · Ties by source, then ID'}
      </small>}
      <Flex wrap gap="md">
        {sources.map(([key, query]) => (
          <Source key={key}>
            <TextLink to={NODE_DESTINATIONS[key].to} params={{ nodeId }} search={{}}>
              All {NODE_DESTINATIONS[key].label.toLowerCase()}
            </TextLink>
            {query.data && limited(query.data) && ' · Limited sample'}
            <Observation<PageMeta> query={query} name={key} />
          </Source>
        ))}
      </Flex>
    </Flex>
  );
}
