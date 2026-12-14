import type { Invoice, Operation, Payment, Transaction } from '../../api/types';
import { paymentsQueryOptions } from '../../api/node-queries';
import { ACTIVITY_LIMIT } from '../../config';

export const activityPage = { pageSize: ACTIVITY_LIMIT };
export const recentPayments = (nodeId: string) => paymentsQueryOptions(nodeId, {}, activityPage);

interface Sources {
  operations: Operation[];
  payments: Payment[];
  invoices: Invoice[];
  transactions: Transaction[];
}

type RecordItem = {
  [K in keyof Sources]: { source: K; item: Sources[K][number] }
}[keyof Sources];

export type Entry = RecordItem & { id: string; key: string; at: string | null; related?: Operation };

function outcomeKey({ result }: Operation) {
  switch (result?.kind) {
    case 'pay_invoice': return `payments/${result.payment_hash}`;
    case 'create_invoice': return `invoices/${result.payment_hash}`;
    case 'send_onchain': return `transactions/${result.txid}`;
  }
}

export function activity({ operations, payments, invoices, transactions }: Sources) {
  const entries = new Map<string, Entry>();
  function add(record: RecordItem, id: string, at: string | null) {
    const key = `${record.source}/${id}`;
    entries.set(key, { ...record, id, key, at });
  }
  for (const item of payments) add({ source: 'payments', item }, item.payment_hash, item.completed_at ?? item.created_at);
  for (const item of invoices) add({ source: 'invoices', item }, item.payment_hash, item.paid_at ?? item.created_at);
  for (const item of transactions) add({ source: 'transactions', item }, item.txid, item.occurred_at);
  for (const item of operations) {
    const key = outcomeKey(item);
    const outcome = key && entries.get(key);
    if (outcome && !outcome.related) outcome.related = item;
    else add({ source: 'operations', item }, item.id, item.created_at);
  }
  const time = (entry: Entry) => entry.at ? Date.parse(entry.at) : -Infinity;
  return [...entries.values()].sort((a, b) => time(b) - time(a) || a.key.localeCompare(b.key));
}
