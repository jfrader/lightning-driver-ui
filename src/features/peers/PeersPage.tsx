import { lazy } from 'react';
import { Mono } from '../../components/text';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { peersQueryOptions } from '../../api/node-queries';
import type { Peer } from '../../api/types';
import { ButtonLink } from '../../components/ButtonLink';
import { RecordLink, RecordList, type RecordColumns } from '../../components/RecordList';
import { recordTitle } from '../../components/record-title';
import { PageHeaderActions } from '../../components/PageHeader';
import { usePageQueryPending } from '../../components/page-pending-context';
import { ShortIdentifier } from '../display/Identifier';
import { NotReported } from '../display/NotReported';
import { StateWord } from '../display/StateWord';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useCurrentNode } from '../nodes/use-current-node';
import { useControlSize } from '../shell/use-shell-layout';
import { connectionLabel, directionLabel } from './labels';
import { BitcoinPeersPage } from '../bitcoin/BitcoinPeersPage';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/peers');
const PeerInspector = lazy(() => import('./PeerInspector'));
const getRowId = (peer: Peer) => peer.pubkey;

function PeerAddress({ peer }: { peer: Peer }) {
  return peer.address ? <Mono size="sm" wrap>{peer.address}</Mono> : <NotReported>Address not reported</NotReported>;
}

function PeerDirection({ peer }: { peer: Peer }) {
  return <>{directionLabel(peer.inbound) ?? <NotReported />}</>;
}

const fields: RecordColumns<Peer> = {
  identity: {
    id: 'peer', header: 'Peer',
    cell: peer => (
      <RecordLink from="/nodes/$nodeId/peers" record="peer" id={peer.pubkey}>
        <ShortIdentifier value={peer.pubkey} />
      </RecordLink>
    ),
  },
  state: { id: 'connection', header: 'Connection', cell: (peer) => <StateWord state={connectionLabel(peer.connected)} /> },
  primary: { id: 'address', header: 'Address', cell: (peer) => <PeerAddress peer={peer} /> },
  secondary: [
    { id: 'direction', header: 'Direction', cell: (peer) => <PeerDirection peer={peer} /> },
  ],
};

export function PeersPage() {
  const node = useCurrentNode();
  return node.kind === 'bitcoin' ? <BitcoinPeersPage /> : <LightningPeersPage />;
}

/** Lightning peers have no reported alias, latency or channel count. */
function LightningPeersPage() {
  const node = useCurrentNode();
  const size = useControlSize();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const peers = useQuery(peersQueryOptions(node.id, { cursor: search.cursor }));
  usePageQueryPending(peers, node.id);

  return (
    <RecordList<Peer>
      header={
        <PageHeaderActions>
          <CapabilityAction node={node} capability="connect_peer">
            <ButtonLink to="/nodes/$nodeId/peers/new" params={{ nodeId: node.id }} search={search} size={size} tone="accent" variant="solid">
              Connect peer
            </ButtonLink>
          </CapabilityAction>
        </PageHeaderActions>
      }
      identity={`${node.id}/peers`}
      caption="Peers"
      query={peers}
      fields={fields}
      getRowId={getRowId}
      emptyTitle="No peers on this node."
      cursor={search.cursor}
      onCursor={(cursor) => void navigate({ search: { cursor } })}
      record="peer"
      selected={search.selected}
      onDismiss={() => void navigate({ search: previous => ({ ...previous, selected: undefined }), resetScroll: false })}
      title={peer => recordTitle('Peer', peer.pubkey)}
      detail={peer => <PeerInspector peer={peer} node={node} />}
    />
  );
}
