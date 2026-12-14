import type { QueryClient } from '@tanstack/react-query';
import { feeEstimatesQueryOptions, nodePolicyQueryOptions } from '../../api/node-queries';
import type { OperationKind } from '../../api/types';

export function prefetchOperationForm(queryClient: QueryClient, nodeId: string, kind: OperationKind) {
  if (['open_channel', 'close_channel', 'send_onchain'].includes(kind)) {
    void queryClient.prefetchQuery(feeEstimatesQueryOptions(nodeId));
  }
  return queryClient.prefetchQuery(nodePolicyQueryOptions(nodeId));
}
