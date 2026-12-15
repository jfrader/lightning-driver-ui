import type { Channel } from '../../api/types';

export const UNKNOWN_PEER_REASON = 'Cannot review a close with an unknown peer.';

export type ChannelWithPeer = Channel & { peer_pubkey: string };

export function hasKnownPeer(channel: Channel): channel is ChannelWithPeer {
  return channel.peer_pubkey !== null;
}

export function isClosableState({ state }: Channel): boolean {
  return state === 'active' || state === 'inactive';
}
