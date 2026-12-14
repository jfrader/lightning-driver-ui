import { Alert } from '@jfrader/ui';
import { hashKey, useIsMutating } from '@tanstack/react-query';
import { feeEstimatesQueryOptions, nodePolicyQueryOptions } from '../../../api/node-queries';
import type { NodeSummary, Operation } from '../../../api/types';
import { useCachedQueryData } from '../../../api/use-cached-query-data';
import { useReviewSnapshot } from '../../forms/use-review-snapshot';
import { ConfirmPanel } from '../ConfirmPanel';
import { useConfirmInFlight } from '../confirming';
import { DiscardLink } from './DiscardLink';
import { FormLink } from './kind-links';
import { KindConsent } from './KindConsent';
import { ReviewFrame } from './ReviewFrame';

/** Review screen title per kind. */
const REVIEW_TITLE: Record<Exclude<Operation['request']['kind'], 'pay_invoice'>, string> = {
  create_invoice: 'Review invoice',
  send_onchain: 'Review send',
  open_channel: 'Review channel open',
  close_channel: 'Review channel close',
  connect_peer: 'Review connection',
  disconnect_peer: 'Review disconnect',
  new_address: 'Review new address',
};

interface KindReviewProps {
  operation: Operation;
  node: NodeSummary | null;
}

function changeNotice(original: Operation, current: Operation, policyChanged: boolean) {
  const before = original.review;
  const after = current.review;
  if (before.amount_sat !== after.amount_sat || before.amount_msat !== after.amount_msat) return 'The reviewed amount changed.';
  if (before.peer_pubkey !== after.peer_pubkey) return 'The reviewed peer changed.';
  if (before.destination !== after.destination) return 'The destination changed.';
  if (before.channel_id !== after.channel_id) return 'The channel changed.';
  if (hashKey([before.fee]) !== hashKey([after.fee])) return 'The reviewed fee changed.';
  if (policyChanged || before.policy_revision !== after.policy_revision) return 'The node policy changed.';
  if (before.digest !== after.digest) return 'The review commitment changed.';
  if (hashKey([original.request]) !== hashKey([current.request])) return 'The requested action changed.';
  return 'The review, node limits or data freshness changed.';
}

/**
 * The review of every kind but payments: what is approved, then one explicit confirmation — a
 * passkey step-up for sensitive kinds, a plain confirm for low-risk ones — or the reason it is blocked.
 */
export function KindReview({ operation: current, node }: KindReviewProps) {
  const policy = useCachedQueryData(nodePolicyQueryOptions(current.node_id).queryKey);
  const action = current.request.kind;
  const hasRate = current.review.fee.control !== 'none';
  const estimates = useCachedQueryData(hasRate ? feeEstimatesQueryOptions(current.node_id).queryKey : null);
  const { operation, invalid } = useReviewSnapshot(current, [
    node?.status.stale, policy?.revision ?? current.review.policy_revision, policy?.read_only ?? false,
    action === 'create_invoice' && [policy?.create_invoice_msat, policy?.invoice_expiry_seconds],
    action === 'send_onchain' && policy?.send_onchain_sat,
    action === 'open_channel' && policy?.open_channel_sat,
    hasRate && policy?.fee_rate_sat_vbyte, estimates?.stale,
  ]);
  const submitting = useIsMutating({ mutationKey: ['confirm-operation', operation.id] });
  const sent = useConfirmInFlight() && submitting > 0;
  const policyChanged = !!policy && (policy.read_only || policy.revision !== operation.review.policy_revision);
  const kind = operation.request.kind;
  if (kind === 'pay_invoice') return null;
  return (
    <ReviewFrame
      operation={operation}
      title={REVIEW_TITLE[kind]}
      consent={<KindConsent operation={operation} node={node} />}
      confirmation={node && !sent && (invalid || policyChanged) ? (
        <Alert tone="warning" title={changeNotice(operation, current, policyChanged)}>
          <FormLink operation={operation} label="Start a new review" />
        </Alert>
      ) : (
        <ConfirmPanel operation={operation} node={node} secondary={(sending) => <DiscardLink operation={operation} sending={sending} />} />
      )}
    />
  );
}
