import { styled } from '@jfrader/ui';
import { TextLink } from '../../components/TextLink';
import { VisuallyHidden } from '../../components/VisuallyHidden';
import { formatDateTime } from '../../lib/time';
import { Amount } from '../display/Amount';
import { StateWord } from '../display/StateWord';
import { INVOICE_STATE } from '../invoices/labels';
import { confirmationsLabel, DIRECTION } from '../onchain/labels';
import { OPERATION_KIND, outcomeLabel } from '../operations/labels';
import { OperationAmount } from '../operations/OperationAmount';
import { PAYMENT_STATE } from '../payments/labels';
import type { Entry } from './activity';

const Row = styled.li(({ theme }) => ({
  position: 'relative', display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: theme.space[3],
  borderBlockEnd: `1px solid ${theme.color.borderSubtle}`, fontSize: theme.textSize.sm,
  '& small': { flexBasis: '100%', color: theme.color.textMuted },
  '& code': {
    position: 'absolute', insetInline: 0, insetBlockEnd: '100%', pointerEvents: 'none',
    display: 'none', overflowWrap: 'anywhere', padding: theme.space[2],
    backgroundColor: theme.color.surface, border: `1px solid ${theme.color.border}`,
  },
  '&:is(:hover, :focus-within) code': { display: 'block' },
}));

export function ActivityRow({ entry, nodeId }: { entry: Entry; nodeId: string }) {
  const { id, related } = entry;
  const params = { nodeId };
  function content() {
    switch (entry.source) {
      case 'payments':
        return <>
          <TextLink to="/nodes/$nodeId" params={params} search={related ? { review: related.id } : { payment: id }}
            hash="lifecycle">
            Payment {entry.item.completed_at ? 'completed' : 'created'}
            <VisuallyHidden>{` (Open payment ${id})`}</VisuallyHidden>
          </TextLink>
          <StateWord state={PAYMENT_STATE[entry.item.state]} />
          <Amount value={entry.item.amount_msat} unit="msat" />
          <span>Fee <Amount value={entry.item.fee_msat} unit="msat" /></span>
        </>;
      case 'invoices':
        return <>
          <TextLink to="/nodes/$nodeId/invoices" params={params} search={{ selected: id }}>
            Invoice {entry.item.paid_at ? 'paid' : 'created'}
          </TextLink>
          <StateWord state={INVOICE_STATE[entry.item.state]} />
          <Amount value={entry.item.paid_at ? entry.item.received_msat : entry.item.amount_msat} unit="msat" />
        </>;
      case 'transactions': {
        const confirmations = confirmationsLabel(entry.item.confirmations);
        return <>
          <TextLink to="/nodes/$nodeId/onchain" params={params} search={{ selected: id }}>On-chain transaction</TextLink>
          <StateWord state={DIRECTION[entry.item.direction]} />
          {confirmations && <StateWord state={confirmations} />}
          <Amount value={entry.item.amount_sat} unit="sat" />
        </>;
      }
      case 'operations':
        return <>
          {entry.item.request.kind === 'pay_invoice'
            ? <TextLink to="/nodes/$nodeId" params={params} search={{ review: id }} hash="lifecycle">Payment review created</TextLink>
            : <TextLink to="/nodes/$nodeId/operations/$operationId" params={{ nodeId, operationId: id }}>
                {OPERATION_KIND[entry.item.request.kind]} · Created
              </TextLink>}
          <StateWord state={outcomeLabel(entry.item)} />
          <OperationAmount operation={entry.item} />
        </>;
    }
  }
  return (
    <Row>
      {content()}
      {related && <TextLink to="/nodes/$nodeId/operations/$operationId" params={{ nodeId, operationId: related.id }}>Related operation</TextLink>}
      <small>{entry.at && entry.source === 'transactions' && 'Occurred '}{entry.at ? formatDateTime(entry.at) : 'Undated'}</small>
      <code>{id} {entry.at}</code>
    </Row>
  );
}
