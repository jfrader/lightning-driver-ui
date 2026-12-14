import { lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { transactionsQueryOptions } from '../../api/node-queries';
import type { Transaction } from '../../api/types';
import { RecordLink, RecordList, type RecordColumns } from '../../components/RecordList';
import { recordTitle } from '../../components/record-title';
import { PageHeaderActions } from '../../components/PageHeader';
import { usePageQueryPending } from '../../components/page-pending-context';
import { Amount } from '../display/Amount';
import { ShortIdentifier } from '../display/Identifier';
import { CapabilityAction } from '../nodes/CapabilityAction';
import { useCurrentNode } from '../nodes/use-current-node';
import { useControlSize } from '../shell/use-shell-layout';
import { MoneyActionButton } from '../shell/MoneyActionButton';
import {
  TransactionBlock,
  TransactionConfirmations,
  TransactionDirection,
  TransactionTime,
} from './TransactionCells';

const route = getRouteApi('/_authed/nodes/$nodeId/_configured/onchain');
const TransactionInspector = lazy(() => import('./TransactionInspector'));
const getRowId = (transaction: Transaction) => transaction.txid;

const fields: RecordColumns<Transaction> = {
  identity: {
    id: 'txid', header: 'Transaction',
    cell: tx => (
      <RecordLink from="/nodes/$nodeId/onchain" record="transaction" id={tx.txid}>
        <TransactionDirection transaction={tx} />
        <ShortIdentifier value={tx.txid} />
      </RecordLink>
    ),
  },
  state: { id: 'confirmations', header: 'Confirmations', cell: (tx) => <TransactionConfirmations transaction={tx} /> },
  primary: { id: 'amount', header: 'Amount', numeric: true, cell: (tx) => <Amount value={tx.amount_sat} unit="sat" /> },
  secondary: [
    { id: 'fee', header: 'Fee', numeric: true, cell: (tx) => <Amount value={tx.fee_sat} unit="sat" /> },
    { id: 'block', header: 'Block', cell: (tx) => <TransactionBlock transaction={tx} /> },
    { id: 'time', header: 'Time (UTC)', width: '9rem', cell: (tx) => <TransactionTime transaction={tx} /> },
  ],
};

export function TransactionsPage() {
  const node = useCurrentNode();
  const size = useControlSize();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const transactions = useQuery(transactionsQueryOptions(node.id, { cursor: search.cursor }));
  usePageQueryPending(transactions, node.id);

  return (
    <RecordList<Transaction>
      header={
        <PageHeaderActions>
          <CapabilityAction node={node} capability="new_address">
            <MoneyActionButton action="new_address" size={size} variant="outline">
              New address
            </MoneyActionButton>
          </CapabilityAction>
          <CapabilityAction node={node} capability="send_onchain">
            <MoneyActionButton action="send_onchain" size={size} tone="accent" variant="solid">
              Send on-chain
            </MoneyActionButton>
          </CapabilityAction>
        </PageHeaderActions>
      }
      identity={`${node.id}/transactions`}
      caption="Transactions"
      query={transactions}
      fields={fields}
      getRowId={getRowId}
      emptyTitle="No on-chain transactions on this node."
      cursor={search.cursor}
      onCursor={(cursor) => void navigate({ search: { cursor } })}
      record="transaction"
      selected={search.selected}
      onDismiss={() => void navigate({ search: previous => ({ ...previous, selected: undefined }), resetScroll: false })}
      title={tx => recordTitle('Transaction', tx.txid)}
      detail={transaction => <TransactionInspector transaction={transaction} />}
    />
  );
}
