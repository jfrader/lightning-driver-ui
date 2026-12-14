import { Alert, Flex } from '@jfrader/ui';
import { getRouteApi } from '@tanstack/react-router';
import { peersQueryOptions } from '../../api/node-queries';
import { useCachedQueryData } from '../../api/use-cached-query-data';
import { Identifier } from '../display/Identifier';
import { FlowFrame } from '../forms/FlowFrame';
import { DisconnectPeerButton } from '../peers/DisconnectPeerButton';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/peers/$pubkey/disconnect');

export function DisconnectPeerEntry() {
  const { nodeId, pubkey } = route.useParams();
  const { cursor, selected } = route.useSearch();
  const page = useCachedQueryData(peersQueryOptions(nodeId, { cursor }).queryKey);
  const connected = selected === pubkey && page?.items.some(peer => peer.pubkey === pubkey && peer.connected);
  return (
    <FlowFrame title="Disconnect peer" capability="disconnect_peer" back={null}>
      {() => connected ? (
        <Flex direction="column" gap="md">
          <Identifier value={pubkey} label="Peer" />
          <DisconnectPeerButton nodeId={nodeId} pubkey={pubkey} />
        </Flex>
      ) : <Alert tone="info" title="No connected peer selected on this page." />}
    </FlowFrame>
  );
}
