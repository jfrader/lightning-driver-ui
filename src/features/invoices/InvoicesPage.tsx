import { lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { invoicesQueryOptions } from '../../api/node-queries';
import type { Invoice } from '../../api/types';
import { FilterSelect } from '../../components/FilterSelect';
import { RecordLink, RecordList, type RecordColumns } from '../../components/RecordList';
import { recordTitle } from '../../components/record-title';
import { PageHeaderActions } from '../../components/PageHeader';
import { usePageQueryPending } from '../../components/page-pending-context';
import { Amount } from '../display/Amount';
import { ShortIdentifier } from '../display/Identifier';
import { StateWord } from '../display/StateWord';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useCurrentNode } from '../nodes/use-current-node';
import { useControlSize } from '../shell/use-shell-layout';
import { MoneyActionButton } from '../shell/MoneyActionButton';
import { ListTime } from '../../components/ListTime';
import { InvoiceDescription, InvoiceExpiryText } from './InvoiceCells';
import { INVOICE_STATE, INVOICE_STATE_LABEL } from './labels';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/invoices');
const InvoiceInspector = lazy(() => import('./InvoiceInspector'));
const getRowId = (invoice: Invoice) => invoice.payment_hash;

const fields: RecordColumns<Invoice> = {
  identity: {
    id: 'description', header: 'Description', width: '12rem',
    cell: invoice => (
      <RecordLink from="/nodes/$nodeId/invoices" record="invoice" id={invoice.payment_hash}>
        <InvoiceDescription invoice={invoice} />
        <ShortIdentifier value={invoice.payment_hash} />
      </RecordLink>
    ),
  },
  state: { id: 'state', header: 'State', width: '10rem', cell: (invoice) => <StateWord state={INVOICE_STATE[invoice.state]} /> },
  primary: { id: 'amount', header: 'Amount', numeric: true, cell: (invoice) => <Amount value={invoice.amount_msat} unit="msat" /> },
  secondary: [
    { id: 'received', header: 'Received', numeric: true, cell: (invoice) => <Amount value={invoice.received_msat} unit="msat" /> },
    { id: 'created', header: 'Created (UTC)', width: '9rem', cell: (invoice) => <ListTime at={invoice.created_at} /> },
    { id: 'expires', header: 'Expires', cell: (invoice) => <InvoiceExpiryText invoice={invoice} /> },
  ],
};

export function InvoicesPage() {
  const node = useCurrentNode();
  const size = useControlSize();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const invoices = useQuery(invoicesQueryOptions(node.id, { status: search.status, cursor: search.cursor }));
  usePageQueryPending(invoices, node.id);

  return (
    <RecordList<Invoice>
      header={
        <PageHeaderActions>
          <CapabilityAction node={node} capability="create_invoice">
            <MoneyActionButton action="create_invoice" size={size} tone="accent" variant="solid">
              Create invoice
            </MoneyActionButton>
          </CapabilityAction>
        </PageHeaderActions>
      }
      toolbar={
        <FilterSelect
          label="State"
          labels={INVOICE_STATE_LABEL}
          value={search.status}
          onChange={(status) => void navigate({ search: { status } })}
        />
      }
      identity={`${node.id}/invoices/${search.status ?? ''}`}
      caption="Invoices"
      query={invoices}
      fields={fields}
      getRowId={getRowId}
      emptyTitle={search.status ? `No invoices in state ${INVOICE_STATE[search.status].label}.` : 'No invoices on this node.'}
      cursor={search.cursor}
      onCursor={(cursor) => void navigate({ search: (previous) => ({ ...previous, cursor, selected: undefined }) })}
      record="invoice"
      selected={search.selected}
      onDismiss={() => void navigate({ search: previous => ({ ...previous, selected: undefined }), resetScroll: false })}
      title={invoice => recordTitle(invoice.description?.trim() || 'Invoice', invoice.payment_hash)}
      detail={invoice => <InvoiceInspector invoice={invoice} />}
    />
  );
}
