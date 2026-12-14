import { useState } from 'react';
import { Button, Flex, styled } from '@jfrader/ui';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { invoicesQueryOptions, operationsQueryOptions, transactionsQueryOptions } from '../../api/node-queries';
import type { NodeSummary, PageMeta } from '../../api/types';
import { TextLink } from '../../components/TextLink';
import { ACTIVITY_LIMIT, NODE_REFRESH_MS } from '../../config';
import { publicPolicyQueryOptions } from '../auth/queries';
import { NODE_DESTINATIONS, surfacesFor } from '../shell/nav-model';
import { activity, activityPage, recentPayments } from './activity';
import { ActivityRow } from './ActivityRow';
import { Observation } from './Observation';

const Feed = styled.ul({ listStyle: 'none', margin: 0, padding: 0 });
const Source = styled.div(({ theme }) => ({
  fontSize: theme.textSize.sm,
}));

export function RecentActivity({ node }: { node: NodeSummary }) {
  const nodeId = node.id;
  const surfaces = surfacesFor(node);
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
  ] as const).filter(([key]) => surfaces.includes(key));
  const entries = activity({
    operations: operations.isEnabled ? operations.data?.items ?? [] : [],
    payments: payments.isEnabled ? payments.data?.items ?? [] : [],
    invoices: invoices.isEnabled ? invoices.data?.items ?? [] : [],
    transactions: transactions.isEnabled ? transactions.data?.items ?? [] : [],
  });
  const [reading, setReading] = useState<string[]>();
  const visible = entries.slice(0, ACTIVITY_LIMIT);
  const added = reading && visible.some(entry => !reading.includes(entry.key));
  const rows = added ? reading.flatMap(key => entries.filter(entry => entry.key === key)) : visible;
  const partial = entries.length > ACTIVITY_LIMIT || sources.some(([, { data }]) =>
    data && (data.truncated || data.next_cursor || data.items.length >= ACTIVITY_LIMIT));
  const empty = !entries.length && !partial && sources.every(([, query]) => query.isSuccess && !query.data.stale);
  return (
    <Flex direction="column" gap="sm">
      {sources.length === 0 ? 'Activity unavailable' : empty && 'No recent activity'}
      <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setReading(undefined); }}>
        {added && <Button onClick={() => setReading(undefined)}>New activity</Button>}
        <Feed aria-label="Recent activity" onFocus={() => setReading(current => current ?? visible.map(entry => entry.key))}>
          {rows.map(entry => <ActivityRow key={entry.key} entry={entry} nodeId={nodeId} />)}
        </Feed>
      </div>
      {partial && <small>Partial activity · Up to {ACTIVITY_LIMIT} per source</small>}
      <Flex wrap gap="md">
        {sources.map(([key, query]) => (
          <Source key={key}>
            <TextLink to={NODE_DESTINATIONS[key].to} params={{ nodeId }} search={{}}>
              All {NODE_DESTINATIONS[key].label.toLowerCase()}
            </TextLink>
            <Observation<PageMeta> query={query} name={key} />
          </Source>
        ))}
      </Flex>
    </Flex>
  );
}
