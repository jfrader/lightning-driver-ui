import { Flex } from '@jfrader/ui';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { operationQueryOptions } from '../../api/node-queries';
import type { NodeSummary } from '../../api/types';
import { ErrorNotice } from '../../components/ErrorNotice';
import { LocalPending } from '../../components/PendingRegion';
import { TextLink } from '../../components/TextLink';
import { formatDateTime } from '../../lib/time';
import { publicPolicyQueryOptions } from '../auth/queries';
import { StateWord } from '../display/StateWord';
import { isInFlight, outcomeLabel } from '../operations/labels';
import { OperationStatusNotice } from '../operations/OperationStatusNotice';
import { OperationTimeline } from '../operations/OperationTimeline';
import { PAYMENT_STATE } from '../payments/labels';
import { recentPayments } from './activity';
import { Observation } from './Observation';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/');

export function PaymentLifecycle({ node }: { node: NodeSummary }) {
  const { payment, review } = route.useSearch();
  const nodeId = node.id;
  const policy = useSuspenseQuery(publicPolicyQueryOptions).data;
  const operation = useQuery({
    ...operationQueryOptions(nodeId, review ?? ''), enabled: !!review && node.read_availability.operations.enabled,
    refetchInterval: query => query.state.data && isInFlight(query.state.data.state) ? policy.operation_poll_seconds * 1000 : false,
  });
  const payments = useQuery({ ...recentPayments(nodeId), enabled: !!payment && !review && node.read_availability.payments.enabled });
  function evidence() {
    if (review && operation.isEnabled) {
      if (operation.isPending) return <LocalPending label="Loading payment review…" />;
      const record = operation.data;
      return <>
        {operation.isError && <ErrorNotice error={operation.error} stale={!!record} onRetry={() => void operation.refetch()} />}
        {record && (record.request.kind === 'pay_invoice' ? <>
          <StateWord state={outcomeLabel(record)} />
          <OperationStatusNotice operation={record} unanswered={false} />
          <OperationTimeline operation={record} />
          <TextLink to="/nodes/$nodeId/operations/$operationId" params={{ nodeId, operationId: review }}>Operation details</TextLink>
        </> : 'Not a payment review')}
      </>;
    }
    if (payment && payments.isEnabled) {
      return <Observation query={payments} name="payment">
        {data => {
          const record = data.items.find(item => item.payment_hash === payment);
          return <>
            {record ? <>
              <StateWord state={PAYMENT_STATE[record.state]} />
              <div>Created {formatDateTime(record.created_at)}</div>
              {record.completed_at && <div>Completed {formatDateTime(record.completed_at)}</div>}
            </> : 'Payment outside recent activity'}
            <TextLink to="/nodes/$nodeId/payments" params={{ nodeId }} search={{ selected: payment }}>Payment details</TextLink>
          </>;
        }}
      </Observation>;
    }
    return payment || review ? 'Payment unavailable' : 'Select a payment';
  }
  return <Flex id="lifecycle" direction="column" gap="sm">{evidence()}</Flex>;
}
