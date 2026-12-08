import { Pill, styled } from '@jfrader/ui';
import { Mono } from '../../components/text';
import { useQuery } from '@tanstack/react-query';
import { fleetQueryOptions } from '../../api/node-queries';
import type { NodeSummary } from '../../api/types';
import { ListTime } from '../../components/ListTime';
import { PagedList } from '../../components/PagedList';
import { usePageQueryPending } from '../../components/page-pending-context';
import type { ResourceColumn } from '../../components/ResourceList';
import { RowBody, RowLine } from '../../components/RowLayout';
import { ROW_PRIMARY_LINK } from '../../components/row-link';
import { TextLink } from '../../components/TextLink';
import { formatInteger, parseWireDecimal } from '../../lib/money';
import { NotReported } from '../display/NotReported';
import { StateWord } from '../display/StateWord';
import { BACKEND_LABEL, NETWORK_LABEL, NODE_STATUS, capabilitySummary, syncLabel, accessLabel } from './labels';
import { surfacesFor } from '../shell/nav-model';

const NodeName = styled.span(({ theme }) => ({ display: 'grid', gap: theme.space[1], minInlineSize: 0 }));

/** The unresolved count in the warning tone: same machine rule, different colour. */
const Count = styled(Mono)(({ theme }) => ({ color: theme.color.warning }));

const Meta = styled.span(({ theme }) => ({
  display: 'inline-flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: theme.space[2],
  fontSize: theme.textSize.xs,
  color: theme.color.textMuted,
}));

function NodeLink({ node }: { node: NodeSummary }) {
  return (
    <TextLink to="/nodes/$nodeId" params={{ nodeId: node.id }} {...ROW_PRIMARY_LINK}>
      {node.label}
    </TextLink>
  );
}

function NetworkPill({ node }: { node: NodeSummary }) {
  return <Pill tone={node.network === 'unknown' ? 'warning' : 'neutral'}>{NETWORK_LABEL[node.network]}</Pill>;
}

/** Observation time and age; `Stale` when it is a cached observation; `Never observed` when none. */
function Observed({ node }: { node: NodeSummary }) {
  const { observed_at: at, stale } = node.status;
  if (at === null) return <NotReported>Never observed</NotReported>;
  return (
    <Meta>
      {stale && <Pill tone="warning">Stale</Pill>}
      <ListTime at={at} />
    </Meta>
  );
}

/** Unresolved operations of one node; links to them when there are any. Never summed across nodes. */
function Unresolved({ node }: { node: NodeSummary }) {
  if (node.kind === 'bitcoin') return <>—</>;
  const count = parseWireDecimal(node.unresolved_operation_count);
  if (count === 0n || !surfacesFor(node).includes('operations')) return <Mono muted>{formatInteger(count)}</Mono>;
  return (
    <TextLink to="/nodes/$nodeId/operations" params={{ nodeId: node.id }} search={{ state: 'nonterminal' }}>
      <Count>{formatInteger(count)}</Count> unresolved
    </TextLink>
  );
}

function columns(): ResourceColumn<NodeSummary>[] {
  return [
    {
      id: 'node',
      header: 'Node',
      cell: (node) => (
        <NodeName>
          <NodeLink node={node} />
          <Mono muted size="xs">{node.id}</Mono>
        </NodeName>
      ),
    },
    { id: 'backend', header: 'Backend', cell: (node) => BACKEND_LABEL[node.backend] },
    { id: 'network', header: 'Network', cell: (node) => <NetworkPill node={node} /> },
    { id: 'status', header: 'Status', cell: (node) => <StateWord state={NODE_STATUS[node.status.status]} /> },
    { id: 'sync', header: 'Chain sync', cell: (node) => syncLabel(node.status.synced_to_chain) },
    { id: 'observed', header: 'Observed', cell: (node) => <Observed node={node} /> },
    { id: 'access', header: 'Access', cell: accessLabel },
    { id: 'actions', header: 'Actions', cell: (node) => capabilitySummary(node) },
    { id: 'unresolved', header: 'Unresolved', numeric: true, cell: (node) => <Unresolved node={node} /> },
  ];
}

/** Phone row: label and status, network · backend · access, observed time and unresolved count. */
function FleetRow({ node }: { node: NodeSummary }) {
  return (
    <RowBody>
      <RowLine align="center">
        <NodeLink node={node} />
        <StateWord state={NODE_STATUS[node.status.status]} />
      </RowLine>
      <Meta>
        <NetworkPill node={node} />
        <span>{BACKEND_LABEL[node.backend]}</span>
        <span>{accessLabel(node)}</span>
      </Meta>
      <RowLine align="center">
        <Observed node={node} />
        {node.unresolved_operation_count !== '0' && <Unresolved node={node} />}
      </RowLine>
      {node.kind === 'bitcoin' && (
        <Meta>
          <span>Actions {capabilitySummary(node)}</span>
          <span>Unresolved —</span>
        </Meta>
      )}
    </RowBody>
  );
}

interface FleetListProps {
  cursor: string | undefined;
  onPage: (cursor: string | undefined) => void;
}

const listColumns = columns();
const getRowId = (node: NodeSummary) => node.id;
const renderRow = (node: NodeSummary) => <FleetRow node={node} />;

/**
 * Every configured node with its own network, status and access. Each row opens that node. There is
 * no fleet-wide money total and no combined activity: nodes are never summed.
 */
export function FleetList({ cursor, onPage }: FleetListProps) {
  const fleet = useQuery(fleetQueryOptions(cursor));
  usePageQueryPending(fleet);
  return (
    <PagedList
      identity="fleet"
      caption="Nodes"
      query={fleet}
      columns={listColumns}
      getRowId={getRowId}
      renderRow={renderRow}
      emptyTitle="No nodes are configured on this server."
      cursor={cursor}
      onCursor={onPage}
    />
  );
}
