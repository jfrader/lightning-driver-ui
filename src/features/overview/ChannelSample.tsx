import { Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { channelsQueryOptions } from '../../api/node-queries';
import { TextLink } from '../../components/TextLink';
import { NODE_REFRESH_MS, OVERVIEW_SAMPLE_LIMIT } from '../../config';
import { ChannelStateCell } from '../channels/ChannelCells';
import { channelName } from '../channels/labels';
import { channelLiquidity, LIQUIDITY_PARTS } from '../channels/liquidity';
import { LiquidityBar } from '../channels/LiquidityBar';
import { Amount } from '../display/Amount';
import { NotReported } from '../display/NotReported';
import { Observation } from './Observation';
import { ShareDetails } from './ShareDetails';

export function ChannelSample({ nodeId }: { nodeId: string }) {
  const query = useQuery({ ...channelsQueryOptions(nodeId, {}), refetchInterval: NODE_REFRESH_MS });
  return (
    <Flex direction="column" gap="sm">
      <Observation query={query} name="channels">
        {({ items, next_cursor, truncated }) => (
          <Flex direction="column" gap="md">
            {!items.length && !next_cursor && !truncated && 'No channels'}
            {(next_cursor || truncated || items.length > OVERVIEW_SAMPLE_LIMIT) && 'Partial channel list'}
            {!!items.length && <NotReported>Receive capacity not reported</NotReported>}
            {[...items].sort((a, b) => a.state.localeCompare(b.state) || a.id.localeCompare(b.id))
              .slice(0, OVERVIEW_SAMPLE_LIMIT).map(channel => {
              const liquidity = channelLiquidity(channel);
              const inconsistent = liquidity && liquidity.local + liquidity.remote > liquidity.capacity;
              return (
                <div key={channel.id} style={{ overflowWrap: 'anywhere' }}>
                  <TextLink to="/nodes/$nodeId/channels" params={{ nodeId }} search={{ selected: channel.id }}>
                    {channelName(channel)}
                  </TextLink>{' '}
                  <ChannelStateCell channel={channel} />
                  <div>Local balance: <Amount value={channel.local_msat} unit="msat" /></div>
                  <div>Remote balance: <Amount value={channel.remote_msat} unit="msat" /></div>
                  <div>Capacity: <Amount value={channel.capacity_sat} unit="sat" /></div>
                  <div>Spendable: <Amount value={channel.spendable_msat} unit="msat" /></div>
                  <div>In-flight: <NotReported /></div>
                  {inconsistent && 'Balances exceed reported capacity'}
                  {liquidity && !inconsistent && liquidity.capacity > 0n &&
                    <ShareDetails total={liquidity.capacity} parts={LIQUIDITY_PARTS.map(({ id, label }) => ({
                      label: id === 'remainder' ? label : `${label} balance`, msat: liquidity[id],
                    }))}>
                      <LiquidityBar name={channelName(channel)} liquidity={liquidity} />
                    </ShareDetails>
                  }
                </div>
              );
            })}
          </Flex>
        )}
      </Observation>
      <TextLink to="/nodes/$nodeId/channels" params={{ nodeId }} search={{}}>All channels</TextLink>
    </Flex>
  );
}
