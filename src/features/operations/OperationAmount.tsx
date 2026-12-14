import type { Operation } from '../../api/types';
import { Amount } from '../display/Amount';
import { NotReported } from '../display/NotReported';

/** Prefer the reported amount to the reviewed amount once the operation succeeds. */
export function OperationAmount({ operation, hideMissing = false }: { operation: Operation; hideMissing?: boolean }) {
  const { result, state } = operation;
  if (state === 'succeeded' && result?.kind === 'pay_invoice') return <Amount value={result.amount_msat} unit="msat" />;
  if (state === 'succeeded' && result?.kind === 'send_onchain') return <Amount value={result.amount_sat} unit="sat" />;
  const { amount_msat: msat, amount_sat: sat } = operation.review;
  if (msat !== null) return <Amount value={msat} unit="msat" />;
  if (sat !== null) return <Amount value={sat} unit="sat" />;
  return hideMissing ? null : <NotReported>No amount</NotReported>;
}
