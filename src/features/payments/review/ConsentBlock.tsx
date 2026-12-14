import type { DecodedInvoice, NodeSummary, Operation } from '../../../api/types';
import { wireToMsat } from '../../../lib/money';
import { MsatAmount } from '../../display/Amount';
import { FeeRatio } from '../../display/FeeRatio';
import { Identifier } from '../../display/Identifier';
import { NotReported } from '../../display/NotReported';
import { Consent, ConsentField, FromField, Hero, LedgerLine, SmallLine } from '../../operations/review/Consent';

interface ConsentBlockProps {
  operation: Operation;
  /** The node's registry entry for its label; `null` for a node no longer configured. */
  node: NodeSummary | null;
  /** The re-decoded invoice, once checked; supplies the description when the request had none. */
  decoded: DecodedInvoice | null;
}

function description(operation: Operation, decoded: DecodedInvoice | null) {
  const requested = operation.request.kind === 'pay_invoice' ? operation.request.params.description : null;
  if (requested) return requested;
  if (decoded?.description) return decoded.description;
  if (decoded?.description_hash) return <NotReported>Description hash only</NotReported>;
  return <NotReported>No description</NotReported>;
}

/**
 * What the passkey approves for a payment, from the immutable server review only: the exact amount,
 * the routing fee cap and its ratio, the maximum total, the full recipient and the node.
 */
export function ConsentBlock({ operation, node, decoded }: ConsentBlockProps) {
  const { review } = operation;
  const amount = review.amount_msat === null ? null : wireToMsat(review.amount_msat, 'msat');
  const maxFee = review.fee.max_fee_msat === null ? null : wireToMsat(review.fee.max_fee_msat, 'msat');
  return (
    <Consent
      kicker="Payment amount"
      ledger={
        <>
          <LedgerLine label="Pay Lightning invoice">
            {amount === null ? <NotReported /> : <Hero msat={amount} />}
          </LedgerLine>
          <LedgerLine label="Maximum routing fee">
            {maxFee === null ? <NotReported /> : <MsatAmount msat={maxFee} />}
            {maxFee !== null && amount !== null && (
              <SmallLine><FeeRatio feeMsat={review.fee.max_fee_msat} amountMsat={review.amount_msat} /></SmallLine>
            )}
          </LedgerLine>
          <LedgerLine label="Maximum total" total>
            {amount === null || maxFee === null ? <NotReported /> : <MsatAmount msat={amount + maxFee} />}
          </LedgerLine>
        </>
      }
    >
      <ConsentField label="Recipient node">
        {review.destination ? <Identifier value={review.destination} label="Recipient node" /> : <NotReported />}
      </ConsentField>
      <ConsentField label="Description">{description(operation, decoded)}</ConsentField>
      <FromField operation={operation} node={node} />
    </Consent>
  );
}
