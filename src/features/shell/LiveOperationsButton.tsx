import { useState } from 'react';
import { Flex, Popover, styled } from '@jfrader/ui';
import type { NodeSummary } from '../../api/types';
import { ErrorNotice } from '../../components/ErrorNotice';
import { ButtonLink } from '../../components/ButtonLink';
import { DISPLAY_LOCALE } from '../../config';
import { formatInteger } from '../../lib/money';
import { StateWord } from '../display/StateWord';
import { isInFlight, OPERATION_KIND, OPERATION_STAGE, OPERATION_STATE } from '../operations/labels';
import { OperationAmount } from '../operations/OperationAmount';
import { useOperationList } from '../operations/use-operation-list';
import { useControlSize } from './use-shell-layout';
import { LiveTrigger, LiveTriggerSlot } from './LiveOperationsTrigger';

const PLURAL = new Intl.PluralRules(DISPLAY_LOCALE);

const List = styled.ul(({ theme }) => ({ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: theme.space[4] }));

export function LiveOperationsButton({ node }: { node: NodeSummary }) {
  const [open, setOpen] = useState(false);
  const size = useControlSize();
  const operations = useOperationList(node.id, { state: 'nonterminal' });
  if (operations.isPending) return <LiveTriggerSlot />;
  const active = [...new Map(operations.data?.items.filter((operation) => operation.state === 'awaiting_confirmation' || isInFlight(operation.state)).map((operation) => [operation.id, operation])).values()];
  if (active.length === 0) return null;
  const more = !!(operations.data?.next_cursor || operations.data?.truncated);
  const total = `${formatInteger(BigInt(active.length))}${more ? '+' : ''}`;
  const plural = more || PLURAL.select(active.length) !== 'one' ? 'operations' : 'operation';

  const content = operations.isError ? <ErrorNotice error={operations.error} onRetry={() => void operations.refetch()} /> : (
    <List>
      {active.map((operation) => (
        <li key={operation.id}>
          <Flex direction="column" gap="sm" align="start">
            <ButtonLink size={size} variant="ghost" to="/nodes/$nodeId/operations/$operationId" params={{ nodeId: node.id, operationId: operation.id }} onClick={() => setOpen(false)}>{OPERATION_KIND[operation.request.kind]}</ButtonLink>
            <OperationAmount operation={operation} />
            <StateWord state={OPERATION_STATE[operation.state]} />
            {operation.stage === 'reconciling' && <span>{OPERATION_STAGE.reconciling}</span>}
          </Flex>
        </li>
      ))}
    </List>
  );

  return (
    <Popover open={open} onOpenChange={setOpen} placement="bottom-end" triggerLabel={total} label="Operations" slots={{ trigger: LiveTrigger }} slotProps={{ trigger: { 'aria-label': `${total} unresolved ${plural}` }, root: { sx: { flexShrink: 0 } } }} content={
      <Flex direction="column" gap="md">
        {content}
        {more && <ButtonLink size={size} variant="ghost" to="/nodes/$nodeId/operations" params={{ nodeId: node.id }} search={{ state: 'nonterminal' }} onClick={() => setOpen(false)}>All unresolved operations</ButtonLink>}
      </Flex>
    } />
  );
}
