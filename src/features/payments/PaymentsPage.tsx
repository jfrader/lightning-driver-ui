import { lazy, useCallback, useMemo } from 'react';
import type { SortState } from '@jfrader/ui';
import { usePageQueryPending } from '../../components/page-pending-context';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { paymentsQueryOptions } from '../../api/node-queries';
import type { Payment } from '../../api/types';
import { ButtonLink } from '../../components/ButtonLink';
import { FilterSelect } from '../../components/FilterSelect';
import { RecordLink, RecordList } from '../../components/RecordList';
import { recordTitle } from '../../components/record-title';
import { Mono } from '../../components/text';
import { ShortIdentifier } from '../display/Identifier';
import { NotReported } from '../display/NotReported';
import { PageHeaderActions } from '../../components/PageHeader';
import { isKeyOf } from '../../lib/guards';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useCurrentNode } from '../nodes/use-current-node';
import { useControlSize } from '../shell/use-shell-layout';
import { MoneyActionButton } from '../shell/MoneyActionButton';
import { PAYMENT_STATE, PAYMENT_STATE_LABEL } from './labels';
import { PAYMENT_SORT, paymentColumns } from './payment-columns';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/payments');
const PaymentInspector = lazy(() => import('./PaymentInspector'));
const getRowId = (payment: Payment) => payment.payment_hash;
const paymentName = (payment: Payment) => recordTitle('Payment', payment.payment_hash);
const fields = paymentColumns(payment => (
  <RecordLink from="/nodes/$nodeId/payments" record="payment" id={payment.payment_hash}>
    {payment.destination ? <ShortIdentifier value={payment.destination} /> : <NotReported />}
    {' '}<Mono size="sm">{paymentName(payment)}</Mono>
  </RecordLink>
));

export function PaymentsPage() {
  const node = useCurrentNode();
  const size = useControlSize();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const payments = useQuery(paymentsQueryOptions(node.id, { status: search.status, cursor: search.cursor }));
  usePageQueryPending(payments, node.id);

  const sort = useMemo(() => search.sort ? { columnId: search.sort, direction: search.dir ?? 'desc' as const } : null, [search.sort, search.dir]);
  const onSort = useCallback((next: SortState | null) =>
    void navigate({
      search: (previous) => ({
        ...previous,
        sort: next && isKeyOf(PAYMENT_SORT, next.columnId) ? next.columnId : undefined,
        dir: next?.direction,
      }),
      replace: true,
    }), [navigate]);

  return (
    <RecordList<Payment>
      header={
        <PageHeaderActions>
          <CapabilityAction node={node} capability="pay_invoice">
            <MoneyActionButton action="pay_invoice" size={size} tone="accent" variant="solid">
              Pay invoice
            </MoneyActionButton>
          </CapabilityAction>
        </PageHeaderActions>
      }
      toolbar={
        <FilterSelect
          label="State"
          labels={PAYMENT_STATE_LABEL}
          value={search.status}
          onChange={(status) => void navigate({ search: { status } })}
        />
      }
      identity={`${node.id}/payments/${search.status ?? ''}`}
      caption="Payments"
      query={payments}
      fields={fields}
      getRowId={getRowId}
      sort={sort}
      onSort={onSort}
      emptyTitle={search.status ? `No payments in state ${PAYMENT_STATE[search.status].label}.` : 'No payments on this node.'}
      cursor={search.cursor}
      onCursor={(cursor) => void navigate({ search: (previous) => ({ ...previous, cursor, selected: undefined }) })}
      record="payment"
      selected={search.selected}
      onDismiss={() => void navigate({ search: previous => ({ ...previous, selected: undefined }), resetScroll: false })}
      dismissLink={
        <ButtonLink
          variant="ghost"
          size={size}
          from="/nodes/$nodeId/payments"
          search={(previous) => ({ ...previous, selected: undefined })}
          resetScroll={false}
        >
          Hide
        </ButtonLink>
      }
      title={paymentName}
      detail={payment => <PaymentInspector payment={payment} />}
    />
  );
}
