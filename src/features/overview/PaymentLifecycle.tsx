import { Flex, styled } from '@jfrader/ui';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { operationQueryOptions, paymentsQueryOptions } from '../../api/node-queries';
import type { NodeSummary, Operation } from '../../api/types';
import { ErrorNotice } from '../../components/ErrorNotice';
import { LocalPending } from '../../components/PendingRegion';
import { TextLink } from '../../components/TextLink';
import { Mono, Muted } from '../../components/text';
import { UtcTime } from '../../components/UtcTime';
import { NODE_REFRESH_MS } from '../../config';
import { publicPolicyQueryOptions } from '../auth/queries';
import { StateWord } from '../display/StateWord';
import { isInFlight, outcomeLabel } from '../operations/labels';
import { OperationStatusNotice } from '../operations/OperationStatusNotice';
import { operationSteps, TIME_NOT_RECORDED, NOT_OBSERVED_YET } from '../operations/operation-steps';
import { PAYMENT_STATE } from '../payments/labels';
import { PaymentPicker } from './PaymentPicker';
import { Observation } from './Observation';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/');

const Timeline = styled.ul(({ theme }) => ({
  margin: 0, paddingInlineStart: theme.space[4], fontSize: theme.textSize.sm,
  '& li': { paddingBlock: theme.space[1] },
  '& li:is(:hover, :focus-visible)::marker': { color: theme.color.accentText },
}));

const source = {
  created: 'Operation creation', authorization: 'Authorization status', dispatch: 'Operation stage',
  updated: 'Operation update', reconciled: 'Reconciliation', final: 'Operation state',
};

function ReviewEvidence({ record }: { record: Operation }) {
  const missingSettlement = record.state === 'succeeded' && record.stage !== 'settled';
  const outcome = missingSettlement ? PAYMENT_STATE.unknown : outcomeLabel(record);
  return <>
    <StateWord state={outcome} />
    {record.state === 'awaiting_confirmation' && 'Open the operation to review and confirm.'}
    {missingSettlement && 'Settlement not reported. Do not pay this invoice again.'}
    <OperationStatusNotice operation={record} unanswered={false} />
    <Timeline aria-label="Operation timeline">
      {operationSteps(record).map(step => {
        const final = step.id === 'final';
        const at = final ? null : step.at;
        const observed = step.status !== 'not_observed' && !(final && missingSettlement);
        const detail = final && observed ? outcome.label : step.detail;
        return (
          <li key={step.id} tabIndex={0} className="app-focus">
            {step.label}{detail && ` · ${detail}`}
            <div><Muted size="xs">
              {source[step.id]} · {at ? <UtcTime value={at} /> : observed ? TIME_NOT_RECORDED : NOT_OBSERVED_YET}
            </Muted></div>
          </li>
        );
      })}
    </Timeline>
  </>;
}

export function PaymentLifecycle({ node }: { node: NodeSummary }) {
  const { payment, review } = route.useSearch();
  const nodeId = node.id;
  const policy = useSuspenseQuery(publicPolicyQueryOptions).data;
  const operation = useQuery({
    ...operationQueryOptions(nodeId, review ?? ''), enabled: !!review && node.read_availability.operations.enabled,
    refetchInterval: query => query.state.data && isInFlight(query.state.data.state) ? policy.operation_poll_seconds * 1000 : false,
  });
  const payments = useQuery({
    ...paymentsQueryOptions(nodeId, {}), enabled: !!payment && !review && node.read_availability.payments.enabled,
    refetchInterval: NODE_REFRESH_MS,
  });
  function evidence() {
    if (review && operation.isEnabled) {
      if (operation.isPending) return <LocalPending label="Loading payment review…" />;
      const record = operation.data;
      return <>
        {operation.isError && <ErrorNotice error={operation.error} stale={!!record} onRetry={() => void operation.refetch()} />}
        {record && (record.request.kind === 'pay_invoice' ? <>
          <ReviewEvidence record={record} />
          <TextLink to="/nodes/$nodeId/operations/$operationId" params={{ nodeId, operationId: review }}>Operation details</TextLink>
        </> : 'Not a payment review')}
      </>;
    }
    if (payment && payments.isEnabled) {
      return <Observation key={`${nodeId}/${payment}`} query={payments} name="payment">
        {data => {
          const record = data.items.find(item => item.payment_hash === payment);
          return <>
            {record ? <>
              <StateWord state={PAYMENT_STATE[record.state]} />
              <div>Created <UtcTime value={record.created_at} /></div>
              {record.completed_at && <div>Completed <UtcTime value={record.completed_at} /></div>}
            </> : 'Payment not on the newest payments page'}
            <TextLink to="/nodes/$nodeId/payments" params={{ nodeId }} search={{ selected: payment }}>Payment details</TextLink>
          </>;
        }}
      </Observation>;
    }
    return payment || review ? 'Payment unavailable' : 'Select a payment';
  }
  const selected = review ?? payment;
  return <Flex id="lifecycle" direction="column" gap="sm">
    <PaymentPicker node={node} selected={selected} />
    {selected && <Mono wrap size="sm">{review ? 'Operation' : 'Node payment'} · {selected}</Mono>}
    {evidence()}
  </Flex>;
}
