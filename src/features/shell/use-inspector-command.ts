import { useQueryClient } from '@tanstack/react-query';
import { useMatches, useRouter } from '@tanstack/react-router';
import { channelsQueryOptions, peersQueryOptions } from '../../api/node-queries';
import type { NodeSummary } from '../../api/types';
import { useCachedQueryData } from '../../api/use-cached-query-data';
import { hasKnownPeer, isClosableState, UNKNOWN_PEER_REASON } from '../channels/is-closable';
import { channelName } from '../channels/labels';
import { shortForm } from '../display/short-form';

export function useInspectorCommand(node: NodeSummary | null) {
  const router = useRouter();
  const client = useQueryClient();
  const match = useMatches({ select: matches => matches.at(-1) });
  const lightning = node?.kind === 'lightning';
  const channels = lightning && match?.routeId === '/_authed/nodes/$nodeId/_configured/channels'
    ? match.search : null;
  const peers = lightning && match?.routeId === '/_authed/nodes/$nodeId/_configured/peers'
    ? match.search : null;
  const channelKey = node && channels?.selected
    ? channelsQueryOptions(node.id, { state: channels.state, cursor: channels.cursor }).queryKey : null;
  const peerKey = node && peers?.selected ? peersQueryOptions(node.id, { cursor: peers.cursor }).queryKey : null;
  const channelPage = useCachedQueryData(channelKey);
  const peerPage = useCachedQueryData(peerKey);
  const channel = channelPage?.items.find(item => item.id === channels?.selected);
  const peer = peerPage?.items.find(item => item.pubkey === peers?.selected);
  // A cache update or navigation can precede React committing the new option list.
  const href = router.state.location.href;
  const current = () => router.latestLocation.href === href;
  if (channelKey && channel && isClosableState(channel)) {
    return {
      capability: 'close_channel',
      label: `Close channel ${channelName(channel)}…`,
      keywords: hasKnownPeer(channel) ? `${channel.id} ${channel.peer_pubkey}` : channel.id,
      disabledReason: hasKnownPeer(channel) ? null : UNKNOWN_PEER_REASON,
      to: '/nodes/$nodeId/channels/$channelId/close',
      params: { channelId: channel.id },
      current: () => current() && client.getQueryData(channelKey) === channelPage,
    } as const;
  }
  if (peerKey && peer?.connected) {
    return {
      capability: 'disconnect_peer',
      label: `Disconnect peer ${shortForm(peer.pubkey)}…`,
      keywords: peer.pubkey,
      to: '/nodes/$nodeId/peers/$pubkey/disconnect',
      params: { pubkey: peer.pubkey },
      current: () => current() && client.getQueryData(peerKey) === peerPage,
    } as const;
  }
}
