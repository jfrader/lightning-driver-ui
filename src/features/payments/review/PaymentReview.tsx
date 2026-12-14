import { useState } from 'react';
import { Alert, Flex } from '@jfrader/ui';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import { balancesQueryOptions, decodeQueryOptions, nodePolicyQueryOptions } from '../../../api/node-queries';
import type { NodeSummary, Operation } from '../../../api/types';
import { LocalPending } from '../../../components/PendingRegion';
import { ErrorNotice } from '../../../components/ErrorNotice';
import { useDeadlineNow } from '../../../lib/use-now';
import { useReviewSnapshot } from '../../forms/use-review-snapshot';
import { ConfirmPanel } from '../../operations/ConfirmPanel';
import { confirmBlockReason } from '../../operations/confirm-block';
import { useConfirmInFlight } from '../../operations/confirming';
import { DiscardLink } from '../../operations/review/DiscardLink';
import { FormLink } from '../../operations/review/kind-links';
import { ReviewFrame } from '../../operations/review/ReviewFrame';
import { ConsentBlock } from './ConsentBlock';
import { PaymentContext } from './PaymentContext';

interface PaymentReviewProps {
  /** An awaiting `pay_invoice` operation; the review renders only from its server record. */
  operation: Operation;
  /** `request.params.bolt11` of that operation. */
  bolt11: string;
  node: NodeSummary | null;
}

/**
 * The payment review. The invoice is decoded again on every review mount; when the decode fails or
 * its payment hash differs from the server review, no confirm button renders.
 */
export function PaymentReview({ operation: current, bolt11, node }: PaymentReviewProps) {
  const policy = useQuery(nodePolicyQueryOptions(current.node_id));
  const balances = useQuery(balancesQueryOptions(current.node_id));
  const balance = balances.data;
  const limits = policy.data;
  const { operation, invalid } = useReviewSnapshot(current, balance && limits ? [
    balance.channel_spendable_msat, balance.channel_local_msat, balance.stale, node?.status.stale,
    limits.revision, limits.pay_invoice_msat, limits.max_routing_fee_msat, limits.read_only,
  ] : null);
  const now = useDeadlineNow(operation.review.expires_at);
  const submitting = useIsMutating({ mutationKey: ['confirm-operation', operation.id] });
  const sent = useConfirmInFlight() && submitting > 0;
  const blocked = confirmBlockReason(operation, node, now);
  const decode = useQuery({ ...decodeQueryOptions(operation.node_id, bolt11), enabled: blocked === null && !invalid });
  const checked = decode.data?.payment_hash === operation.review.payment_hash ? decode.data : null;
  const [decoded, setDecoded] = useState(checked);
  if (!decoded && checked) setDecoded(checked);
  const changed = invalid || (decoded && decoded !== checked) ||
    (limits && (limits.read_only || limits.revision !== operation.review.policy_revision));

  let confirmation;
  if (blocked !== null) {
    confirmation = <ConfirmPanel operation={operation} node={node} />;
  } else if (!sent && changed) {
    confirmation = (
      <Alert tone="warning" title="The review, node limits or balance changed.">
        <FormLink operation={operation} label="Start a new review" />
      </Alert>
    );
  } else if (decode.isPending) {
    confirmation = <LocalPending label="Checking the invoice again…" />;
  } else if (!decoded) {
    confirmation = (
      <Flex direction="column" gap="sm" align="start">
        <Alert tone="warning" title="The invoice could not be checked again.">
          Nothing was sent.
        </Alert>
        <DiscardLink operation={operation} sending={false} />
      </Flex>
    );
  } else if (!sent && (policy.isError || balances.isError)) {
    const failed = policy.isError ? policy : balances;
    confirmation = <ErrorNotice error={failed.error} onRetry={() => void failed.refetch()} />;
  } else if (!limits || !balance) {
    confirmation = <LocalPending label="Checking node limits and balance…" />;
  } else {
    confirmation = (
      <>
        <PaymentContext operation={operation} policy={limits} balances={balance} />
        <ConfirmPanel operation={operation} node={node} secondary={(sending) => <DiscardLink operation={operation} sending={sending} />} />
      </>
    );
  }

  return (
    <ReviewFrame
      operation={operation}
      title="Review payment"
      consent={<ConsentBlock operation={operation} node={node} decoded={decoded} />}
      confirmation={confirmation}
      decoded={decoded}
    />
  );
}
