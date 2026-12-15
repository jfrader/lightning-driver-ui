import { lazy } from 'react';
import { Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { channelsQueryOptions, channelStateParam } from '../../api/node-queries';
import type { Channel } from '../../api/types';
import { ButtonLink } from '../../components/ButtonLink';
import { Disclosure } from '../../components/Disclosure';
import { FilterSelect } from '../../components/FilterSelect';
import { PageHeaderActions } from '../../components/PageHeader';
import { usePageQueryPending } from '../../components/page-pending-context';
import { RecordList, type RecordColumns } from '../../components/RecordList';
import { ROW_PRIMARY_LINK } from '../../components/row-link';
import { Mono } from '../../components/text';
import { TextLink } from '../../components/TextLink';
import { VisuallyHidden } from '../../components/VisuallyHidden';
import { TABLE_QUERY } from '../../config';
import { useMediaQuery } from '../../lib/use-media-query';
import { ShortIdentifier } from '../display/Identifier';
import { ShareKey } from '../display/ShareKey';
import { labelsOf } from '../display/state-labels';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useCurrentNode } from '../nodes/use-current-node';
import { useControlSize } from '../shell/use-shell-layout';
import { ChannelLiquidityCell, ChannelStateCell } from './ChannelCells';
import { CHANNEL_STATE, channelName } from './labels';
import { LIQUIDITY_PARTS } from './liquidity';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/channels');
const ChannelInspector = lazy(() => import('./ChannelInspector'));
const CHANNEL_STATE_LABEL = labelsOf(CHANNEL_STATE);
const getRowId = (channel: Channel) => channel.id;
const fields: RecordColumns<Channel> = {
  identity: { id: 'channel', header: 'Peer / channel', width: '12rem', cell: identity },
  state: { id: 'state', header: 'State', width: '9rem', cell: channel => <ChannelStateCell channel={channel} /> },
  primary: { id: 'liquidity', header: 'Local / remote', cell: channel => <ChannelLiquidityCell channel={channel} /> },
};

function identity(channel: Channel) {
  return (
    <TextLink
      from="/nodes/$nodeId/channels"
      search={previous => ({ ...previous, selected: channel.id })}
      {...ROW_PRIMARY_LINK}
      resetScroll={false}
    >
      <VisuallyHidden>Open channel </VisuallyHidden>
      <Mono size="sm">{channelName(channel)}</Mono>
      <ShortIdentifier value={channel.peer_pubkey} />
    </TextLink>
  );
}

export function ChannelsPage() {
  const node = useCurrentNode();
  const size = useControlSize();
  const table = useMediaQuery(TABLE_QUERY);
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const state = channelStateParam(search.state);
  const channels = useQuery(channelsQueryOptions(node.id, { state: search.state, cursor: search.cursor }));
  usePageQueryPending(channels, node.id);
  const key = <ShareKey label="Liquidity key" items={LIQUIDITY_PARTS} />;
  return (
    <RecordList<Channel>
      header={
        <PageHeaderActions>
          <CapabilityAction node={node} capability="open_channel">
            <ButtonLink to="/nodes/$nodeId/channels/new" params={{ nodeId: node.id }} search={search} size={size} variant="outline">
              Open channel…
            </ButtonLink>
          </CapabilityAction>
        </PageHeaderActions>
      }
      toolbar={
        <Flex direction={table ? 'row' : 'column'} wrap gap="md" align={table ? 'center' : 'stretch'}>
          <FilterSelect
            label="State"
            labels={CHANNEL_STATE_LABEL}
            value={state}
            onChange={next => void navigate({ search: { state: next ?? 'all' } })}
          />
          {table && key}
          <Disclosure value="liquidity" label="Liquidity">
            {!table && key}
            <p>Capacity in neither balance can include fees, reserves and in-flight payments.</p>
          </Disclosure>
        </Flex>
      }
      identity={`${node.id}/channels/${state ?? ''}`}
      caption="Channels"
      query={channels}
      getRowId={getRowId}
      fields={fields}
      emptyTitle={state ? `No channels in state ${CHANNEL_STATE[state].label}.` : 'No channels on this node.'}
      cursor={search.cursor}
      onCursor={cursor => void navigate({ search: previous => ({ ...previous, cursor, selected: undefined }) })}
      record="channel"
      selected={search.selected}
      onDismiss={() => void navigate({ search: previous => ({ ...previous, selected: undefined }), resetScroll: false })}
      title={channel => `Channel ${channelName(channel)}`}
      detail={channel => <ChannelInspector channel={channel} node={node} />}
    />
  );
}
