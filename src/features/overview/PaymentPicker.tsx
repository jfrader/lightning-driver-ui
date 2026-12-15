import { Flex } from '@jfrader/ui';
import { useQuery } from '@tanstack/react-query';
import type { NodeSummary } from '../../api/types';
import { operationsQueryOptions } from '../../api/node-queries';
import { Disclosure } from '../../components/Disclosure';
import { Mono } from '../../components/text';
import { TextLink } from '../../components/TextLink';
import { ACTIVITY_LIMIT } from '../../config';
import { activity, activityPage, recentPayments } from './activity';

export function PaymentPicker({ node, selected }: { node: NodeSummary; selected?: string }) {
  const { id: nodeId, read_availability: reads } = node;
  // Observe the feed's bounded pages without starting another read or poll.
  const operations = useQuery({ ...operationsQueryOptions(nodeId, {}, activityPage), enabled: false });
  const payments = useQuery({ ...recentPayments(nodeId), enabled: false });
  const choices = activity({
    operations: reads.operations.enabled
      ? operations.data?.items.slice(0, ACTIVITY_LIMIT).filter(op => op.request.kind === 'pay_invoice') ?? [] : [],
    payments: reads.payments.enabled ? payments.data?.items.slice(0, ACTIVITY_LIMIT) ?? [] : [],
    invoices: [], transactions: [],
  });
  if (!choices.length) return null;
  return (
    <Disclosure key={selected} value="payment" label="Choose recent payment" unmountClosed>
      <Flex direction="column" gap="sm">
        {choices.map(entry => {
          const review = entry.related?.id ?? (entry.source === 'operations' ? entry.id : undefined);
          return (
            <TextLink key={entry.key} to="/nodes/$nodeId" params={{ nodeId }} hash="lifecycle"
              search={review ? { review } : { payment: entry.id }}>
              {review ? 'Review' : 'Payment'} <Mono wrap size="sm">{review ?? entry.id}</Mono>
            </TextLink>
          );
        })}
      </Flex>
    </Disclosure>
  );
}
