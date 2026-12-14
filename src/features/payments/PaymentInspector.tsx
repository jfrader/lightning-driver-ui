import { Mono } from '../../components/text';
import type { Payment } from '../../api/types';
import { DetailList } from '../../components/DetailList';
import { LiveUtcTime, UtcTime } from '../../components/UtcTime';
import { Amount } from '../display/Amount';
import { FeeRatio } from '../display/FeeRatio';
import { Identifier } from '../display/Identifier';
import { NotReported } from '../display/NotReported';
import { PaymentState } from './PaymentState';

/** The selected payment's facts with full, copyable identifiers. Read-only: no retry, no pay again. */
export default function PaymentInspector({ payment }: { payment: Payment }) {
  return (
    <DetailList
      items={[
        { label: 'State', value: <PaymentState state={payment.state} /> },
        { label: 'Amount', numeric: true, value: <Amount value={payment.amount_msat} unit="msat" /> },
        { label: 'Fee', numeric: true, value: <Amount value={payment.fee_msat} unit="msat" /> },
        {
          label: 'Fee / amount',
          numeric: true,
          value: <FeeRatio feeMsat={payment.fee_msat} amountMsat={payment.amount_msat} />,
        },
        { label: 'Created', value: <LiveUtcTime value={payment.created_at} /> },
        { label: 'Completed', value: <UtcTime value={payment.completed_at} /> },
        {
          label: 'Destination',
          stacked: true,
          value: payment.destination ? <Identifier value={payment.destination} label="Destination" /> : <NotReported />,
        },
        { label: 'Payment hash', stacked: true, value: <Identifier value={payment.payment_hash} label="Payment hash" /> },
        { label: 'Node state', value: <Mono size="sm">{payment.backend_state}</Mono> },
      ]}
    />
  );
}
