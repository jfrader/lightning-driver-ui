import { styled } from '@jfrader/ui';
import { Muted } from '../../components/text';
import type { Channel } from '../../api/types';
import { MsatAmount } from '../display/Amount';
import { Identifier, ShortIdentifier } from '../display/Identifier';
import { NotReported } from '../display/NotReported';
import { StateWord } from '../display/StateWord';
import { CHANNEL_STATE, channelName } from './labels';
import { channelLiquidity } from './liquidity';
import { LiquidityBar } from './LiquidityBar';

export function ChannelPeer({ channel, full = false }: { channel: Channel; full?: boolean }) {
  const key = channel.peer_pubkey;
  if (key === null) return <NotReported>Unknown peer</NotReported>;
  return full ? <Identifier value={key} label="Peer" /> : <ShortIdentifier value={key} />;
}

/** A floor width so an auto-layout table cell never collapses the chart to zero. */
const Cell = styled.div(({ theme }) => ({ display: 'grid', gap: theme.space[1], minInlineSize: '10rem' }));

const Split = styled.div(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  columnGap: theme.space[3],
  fontSize: theme.textSize.sm,
}));

/** The bar plus the exact local (left) and remote (right) amounts it draws. */
export function ChannelLiquidityCell({ channel }: { channel: Channel }) {
  const liquidity = channelLiquidity(channel);
  if (!liquidity) return <NotReported>Balances not reported</NotReported>;
  return (
    <Cell>
      <LiquidityBar name={channelName(channel)} liquidity={liquidity} />
      <Split>
        <span><Muted>Local</Muted> <MsatAmount msat={liquidity.local} /></span>
        <span><Muted>Remote</Muted> <MsatAmount msat={liquidity.remote} /></span>
      </Split>
    </Cell>
  );
}

/** State word, plus the private flag when the node reports one. */
export function ChannelStateCell({ channel }: { channel: Channel }) {
  return (
    <span>
      <StateWord state={CHANNEL_STATE[channel.state]} />
      {channel.private && <Muted size="xs"> · private</Muted>}
    </span>
  );
}
