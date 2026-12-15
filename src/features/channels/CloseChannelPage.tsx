import { Alert } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { ContractError } from '../../api/errors';
import { listChannels } from '../../api/node-api';
import { nodeKeys } from '../../api/node-queries';
import type { NodePolicy } from '../../api/types';
import { ErrorNotice } from '../../components/ErrorNotice';
import { LocalPending } from '../../components/PendingRegion';
import { PAGE_LIMIT } from '../../config';
import { FlowFrame } from '../forms/FlowFrame';
import { ListLink } from '../operations/review/kind-links';
import { CloseChannelForm } from './CloseChannelForm';
import { hasKnownPeer, isClosableState, UNKNOWN_PEER_REASON } from './is-closable';
import { CHANNEL_STATE } from './labels';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/channels/$channelId/close');

/** A bounded snapshot can omit records that a narrower state filter returns. */
async function findChannel(nodeId: string, channelId: string, signal: AbortSignal) {
  let incomplete = false;
  for (const state of [undefined, ...Object.keys(CHANNEL_STATE)]) {
    let truncated = false;
    let cursor: string | undefined;
    const seen = new Set<string>();
    do {
      if (cursor !== undefined) {
        if (seen.has(cursor)) throw new ContractError('channels', 'Repeated cursor');
        seen.add(cursor);
      }
      const page = await listChannels(nodeId, { limit: PAGE_LIMIT, state, cursor }, signal);
      const channel = page.items.find(item => item.id === channelId);
      if (channel) return channel;
      truncated ||= page.truncated;
      cursor = page.next_cursor ?? undefined;
    } while (cursor !== undefined);
    if (!state && !truncated) return null;
    if (state && truncated) incomplete = true;
  }
  return incomplete ? 'incomplete' : null;
}

function ChannelLookup({ policy }: { policy: NodePolicy }) {
  const { nodeId, channelId } = route.useParams();
  const lookup = useQuery({
    queryKey: [...nodeKeys.detail(nodeId, 'channels'), channelId],
    queryFn: ({ signal }) => findChannel(nodeId, channelId, signal),
  });
  if (lookup.isPending) return <LocalPending label="Loading the channel…" />;
  if (lookup.isError) return <ErrorNotice error={lookup.error} onRetry={() => void lookup.refetch()} />;
  const channel = lookup.data;
  if (channel === 'incomplete') return <Alert tone="warning" title="The channel list is incomplete." />;
  if (!channel) return <Alert tone="info" title="This channel is not on this node's channel list." />;
  if (!isClosableState(channel)) return <Alert tone="info" title="Only an active or inactive channel can be closed." />;
  if (!hasKnownPeer(channel)) return <Alert tone="info" title={UNKNOWN_PEER_REASON} />;
  return <CloseChannelForm nodeId={nodeId} channel={channel} policy={policy} />;
}

export function CloseChannelPage() {
  const { nodeId } = route.useParams();
  return (
    <FlowFrame title="Close channel" capability="close_channel" back={<ListLink nodeId={nodeId} list="channels" />}>
      {({ policy }) => <ChannelLookup policy={policy} />}
    </FlowFrame>
  );
}
