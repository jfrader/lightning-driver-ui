import { Alert, Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { bitcoinQueryOptions } from '../../api/monitoring';
import { DetailList } from '../../components/DetailList';
import { ErrorNotice } from '../../components/ErrorNotice';
import { Freshness } from '../../components/Freshness';
import { PagePending } from '../../components/page-pending';
import { PendingRegion } from '../../components/PendingRegion';
import { usePageQueryPending } from '../../components/page-pending-context';
import { Section } from '../../components/Section';
import { ButtonLink } from '../../components/ButtonLink';
import { WorkLayout } from '../../components/WorkLayout';
import { DISPLAY_LOCALE } from '../../config';
import { formatDurationSeconds } from '../../lib/duration';
import { parseWireDecimal } from '../../lib/money';
import { formatByteSize, formatBytes } from '../../lib/size';
import { NETWORK_LABEL, syncLabel } from '../nodes/labels';
import { StateWord } from '../display/StateWord';
import { useCurrentNode } from '../nodes/use-current-node';
import { Sparkline } from '../overview/Sparkline';
import { numberValue, unitValue } from '../display/quantity';
import { surfacesFor } from '../shell/nav-model';
import { useControlSize } from '../shell/use-shell-layout';

const BASIS_POINTS_PER_UNIT = 10_000;

export function BitcoinOverview() {
  const size = useControlSize();
  const node = useCurrentNode();
  const query = useQuery(bitcoinQueryOptions(node.id));
  usePageQueryPending(query, node.id);
  if (query.isPending) return <PagePending />;
  if (query.isError && !query.data)
    return (
      <Section title="Needs attention">
        <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
      </Section>
    );
  const info = query.data;
  const mismatch = node.network !== info.network;
  const progress = new Intl.NumberFormat(DISPLAY_LOCALE, { style: 'percent', maximumFractionDigits: 2 }).format(
    Number(info.verification_progress_bp) / BASIS_POINTS_PER_UNIT,
  );
  const chainData = info.size_on_disk === null ? null : parseWireDecimal(info.size_on_disk);
  const uptime = info.uptime_seconds === null ? null : parseWireDecimal(info.uptime_seconds);
  const synced = info.initial_block_download ? false : node.status.synced_to_chain;
  const content = (
    <WorkLayout
      asideLabel="Node details"
      main={
        <Flex direction="column" gap="lg">
          <Section title="Chain">
            <DetailList
              items={[
                { label: 'Chain sync', value: <StateWord state={{
                  label: synced === false ? `Syncing · ${progress}` : syncLabel(synced),
                  tone: synced === null ? 'unknown' : synced ? 'success' : 'info',
                }} /> },
                { label: 'Verification progress', value: progress },
                { label: 'Block height', value: numberValue(info.blocks) },
                { label: 'Headers', value: numberValue(info.headers) },
                { label: 'Initial block download', value: info.initial_block_download ? 'Yes' : 'No' },
              ]}
            />
          </Section>
          <Section title="Needs attention">
            <Flex direction="column" gap="sm">
              {mismatch && (
                <Alert tone="danger" title="Network mismatch">
                  Expected {NETWORK_LABEL[node.network]} · Reported {NETWORK_LABEL[info.network]}
                </Alert>
              )}
              {info.warnings.map((warning, index) => (
                <Alert key={`${index}-${warning}`} tone="warning" title={warning} />
              ))}
              {info.stale && <Alert tone="warning" title="Observation is stale" />}
              {node.status.error_code && (
                <Alert tone="warning" title="Observation failed">
                  {node.status.error_code}
                </Alert>
              )}
              {!mismatch && !info.stale && !node.status.error_code && info.warnings.length === 0 && (
                <span>No warnings</span>
              )}
            </Flex>
          </Section>
          <Section
            title="Network"
            action={
              surfacesFor(node).includes('peers') && (
                <ButtonLink variant="ghost" size={size} to="/nodes/$nodeId/peers" params={{ nodeId: node.id }}>
                  View peers
                </ButtonLink>
              )
            }
          >
            <DetailList
              items={[
                { label: 'Peers', value: numberValue(info.connections) },
                { label: 'Inbound', value: numberValue(info.connections_in) },
                { label: 'Outbound', value: numberValue(info.connections_out) },
              ]}
            />
          </Section>
          <Section title="Mempool">
            <Sparkline node={node} metric="Transactions" unit="transactions" value={info.mempool.transactions}
              at={query.isError || info.stale ? null : info.observed_at} />
            <DetailList
              items={[
                { label: 'Transactions', value: numberValue(info.mempool.transactions) },
                { label: 'Virtual size', value: unitValue(info.mempool.vsize, 'byte') },
                { label: 'Memory usage', value: unitValue(info.mempool.usage, 'byte') },
              ]}
            />
          </Section>
          <Section title="Storage">
            <DetailList
              items={[
                {
                  label: 'Chain data',
                  value: chainData === null ? 'Not reported' : `${formatByteSize(chainData)} (${formatBytes(chainData)})`,
                },
                { label: 'Pruned', value: info.pruned ? 'Yes' : 'No' },
                { label: 'Prune height', value: numberValue(info.prune_height) },
              ]}
            />
          </Section>
        </Flex>
      }
      aside={
        <Section title="Node details">
          <DetailList
            items={[
              { label: 'Network', value: NETWORK_LABEL[info.network] },
              { label: 'Protocol version', value: numberValue(info.version) },
              { label: 'Subversion', value: info.subversion || 'Not reported' },
              { label: 'Uptime', value: uptime === null ? 'Not reported' : formatDurationSeconds(Number(uptime)) },
            ]}
          />
          <Freshness observedAt={info.observed_at} stale={info.stale} />
        </Section>
      }
    />
  );
  return (
    <PendingRegion mode="local" identity={`${node.id}/bitcoin`} pending={false} refreshing={query.isFetching} label="Loading Bitcoin node…">
      {query.isError && <ErrorNotice error={query.error} stale onRetry={() => void query.refetch()} />}
      {content}
    </PendingRegion>
  );
}
