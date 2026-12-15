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
export function channelName({ short_channel_id, funding_outpoint, id }: Channel): string {
  if (short_channel_id) return short_channel_id;
  if (!funding_outpoint && id.length <= 18) return id;
  const value = funding_outpoint ?? id;
  return `${value.slice(0, 8)}…${value.slice(funding_outpoint ? value.indexOf(':') : -6)}`;
}

export const CLOSE_TYPE: Record<NonNullable<Channel['close_type']>, string> = {
  cooperative: 'Cooperative',
  unilateral: 'Unilateral (force close)',
  unknown: 'Not determined',
};
