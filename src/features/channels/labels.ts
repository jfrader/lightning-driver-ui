import type { Channel, ChannelState } from '../../api/types';
import type { StateLabel } from '../display/StateWord';

export const CHANNEL_STATE: Record<ChannelState, StateLabel> = {
  opening: { label: 'Opening', tone: 'info' },
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'unknown' },
  closing: { label: 'Closing', tone: 'info' },
  closed: { label: 'Closed', tone: 'unknown' },
  unknown: { label: 'State unknown', tone: 'unknown' },
};

/** A channel's short name: short channel id, truncated funding outpoint, or truncated channel id. */
export function channelName(channel: Channel): string {
  if (channel.short_channel_id) return channel.short_channel_id;
  if (channel.funding_outpoint) {
    const [txid, index] = channel.funding_outpoint.split(':');
    return `${txid.slice(0, 8)}…:${index ?? '0'}`;
  }
  const { id } = channel;
  return id.length <= 18 ? id : `${id.slice(0, 8)}…${id.slice(-6)}`;
}

export const CLOSE_TYPE: Record<NonNullable<Channel['close_type']>, string> = {
  cooperative: 'Cooperative',
  unilateral: 'Unilateral (force close)',
  unknown: 'Not determined',
};
