import { Flex, styled } from '@jfrader/ui';
import { Mono } from '../../components/text';
import type { Channel, NodeSummary } from '../../api/types';
import { ButtonLink } from '../../components/ButtonLink';
import { DetailList, type DetailItem } from '../../components/DetailList';
import { Disclosure } from '../../components/Disclosure';
import { Amount, MsatAmount } from '../display/Amount';
import { Identifier } from '../display/Identifier';
import { NotReported } from '../display/NotReported';
import { ShareSwatch } from '../display/ShareSwatch';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useControlSize } from '../shell/use-shell-layout';
import { ChannelPeer, ChannelStateCell } from './ChannelCells';
import { hasKnownPeer, isClosableState, UNKNOWN_PEER_REASON } from './is-closable';
import { CLOSE_TYPE, channelName } from './labels';
import { channelLiquidity, LIQUIDITY_PARTS, type ChannelLiquidity } from './liquidity';
import { LiquidityBar } from './LiquidityBar';

const Stack = styled.div(({ theme }) => ({ display: 'grid', gap: theme.space[4], minInlineSize: 0 }));

const Keyed = styled.span({ display: 'inline-flex', alignItems: 'center' });

function balanceItems(channel: Channel, liquidity: ChannelLiquidity | null): DetailItem[] {
  const capacity: DetailItem = { label: 'Capacity', numeric: true, value: <Amount value={channel.capacity_sat} unit="sat" /> };
  const spendable: DetailItem = { label: 'Spendable', numeric: true, value: <Amount value={channel.spendable_msat} unit="msat" /> };
  if (!liquidity) {
    return [
      capacity,
      { label: 'Local', numeric: true, value: <Amount value={channel.local_msat} unit="msat" /> },
      { label: 'Remote', numeric: true, value: <Amount value={channel.remote_msat} unit="msat" /> },
      spendable,
    ];
  }
  return [
    capacity,
    ...LIQUIDITY_PARTS.map((part) => ({
      label: part.label,
      numeric: true,
      value: (
        <Keyed>
          <ShareSwatch tone={part.tone} />
          <MsatAmount msat={liquidity[part.id]} />
        </Keyed>
      ),
    })),
    spendable,
  ];
}

interface ChannelInspectorProps {
  channel: Channel;
  node: NodeSummary;
}

/** One channel: the same numbers as its row, plus spendable, identifiers and the close entry. */
export default function ChannelInspector({ channel, node }: ChannelInspectorProps) {
  const size = useControlSize();
  const liquidity = channelLiquidity(channel);
  const name = channelName(channel);
  const facts: DetailItem[] = [
    ...balanceItems(channel, liquidity),
    {
      label: 'Visibility',
      value: channel.private === null ? <NotReported /> : channel.private ? 'Private' : 'Public',
    },
    ...(channel.close_type === null ? [] : [{ label: 'Close type', value: CLOSE_TYPE[channel.close_type] }]),
  ];
  const identity: DetailItem[] = [
    { label: 'Short channel ID', stacked: true, value: channel.short_channel_id ? <Identifier value={channel.short_channel_id} label="Short channel ID" grouped={false} /> : <NotReported /> },
    { label: 'Channel ID', stacked: true, value: <Identifier value={channel.id} label="Channel ID" grouped={false} /> },
    { label: 'Peer', stacked: true, value: <ChannelPeer channel={channel} full /> },
    {
      label: 'Funding outpoint',
      stacked: true,
      value: channel.funding_outpoint ? <Identifier value={channel.funding_outpoint} label="Funding outpoint" /> : <NotReported />,
    },
    { label: 'Node state', value: <Mono size="sm" wrap>{channel.backend_state}</Mono> },
  ];
  return (
    <Stack>
      <Flex wrap gap="sm" align="center">
        <ChannelPeer channel={channel} />
        <ChannelStateCell channel={channel} />
      </Flex>
      {liquidity ? <LiquidityBar name={name} liquidity={liquidity} size="detail" /> : <NotReported>Balances not reported</NotReported>}
      <DetailList items={facts} />
      <Disclosure value="technical" label="Technical details">
        <DetailList items={identity} />
      </Disclosure>
      {isClosableState(channel) && (
        <CapabilityAction node={node} capability="close_channel" disabledReason={hasKnownPeer(channel) ? null : UNKNOWN_PEER_REASON}>
          <ButtonLink
            to="/nodes/$nodeId/channels/$channelId/close"
            params={{ nodeId: node.id, channelId: channel.id }}
            search
            size={size}
            variant="outline"
            tone="danger"
            style={{ justifySelf: 'start' }}
          >
            Close channel…
          </ButtonLink>
        </CapabilityAction>
      )}
    </Stack>
  );
}
