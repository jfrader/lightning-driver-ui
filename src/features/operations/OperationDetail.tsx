import { Flex, styled } from '@jfrader/ui';
import { StateWord } from '../display/StateWord';
import { Mono } from '../../components/text';
import type { NodeSummary, Operation } from '../../api/types';
import { ButtonLink } from '../../components/ButtonLink';
import { Disclosure } from '../../components/Disclosure';
import { UtcTime } from '../../components/UtcTime';
import { Section } from '../../components/Section';
import { WorkLayout } from '../../components/WorkLayout';
import { READING_WIDTH } from '../../config';
import { NodePaymentRecord } from '../payments/NodePaymentRecord';
import { ConsentBlock } from '../payments/review/ConsentBlock';
import { useControlSize } from '../shell/use-shell-layout';
import { OPERATION_NOUN, outcomeLabel } from './labels';
import { OperationAmount } from './OperationAmount';
import { OperationResultDetails } from './OperationResultDetails';
import { OperationReceipt } from './OperationReceipt';
import { KindConsent } from './review/KindConsent';
import { OperationStatusNotice } from './OperationStatusNotice';
import { OperationTimeline } from './OperationTimeline';
import { ReviewDetails } from './ReviewDetails';
import { useOperationSheet } from './sheet-context';

const TitleRow = styled.div(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: theme.space[3],
  rowGap: theme.space[1],
}));

const Title = styled.h2(({ theme }) => ({ margin: 0, fontSize: theme.textSize.xl, fontWeight: theme.fontWeight.semibold }));

interface OperationDetailProps {
  operation: Operation;
  /** The node's registry entry; `null` for a node the server no longer configures. */
  node: NodeSummary | null;
  unanswered: boolean;
}

/**
 * What happened to one operation after review: what is known, the result, the recorded timeline and
 * the immutable review it came from. Status reads only; nothing here confirms, retries or repeats.
 */
export function OperationDetail({ operation, node, unanswered }: OperationDetailProps) {
  const sheet = useOperationSheet();
  const size = useControlSize();
  const nodeId = operation.node_id;
  const isPayment = operation.request.kind === 'pay_invoice';
  const { result, review } = operation;
  const hasReceipt = result?.kind === operation.request.kind &&
    (result.kind === 'create_invoice' || result.kind === 'new_address');
  const completedReceipt = hasReceipt && operation.state === 'succeeded';

  const main = (
    <>
      {!completedReceipt && <OperationStatusNotice operation={operation} unanswered={unanswered} />}
      {hasReceipt && !completedReceipt && <OperationReceipt operation={operation} />}
      {result && result.kind !== 'new_address' && (
        <Section title={hasReceipt ? 'Invoice details' : 'Result'}>
          <OperationResultDetails result={result} />
        </Section>
      )}
      <Section title="Timeline">
        <OperationTimeline operation={operation} />
      </Section>
      <div id="reviewed">
        <Disclosure value="reviewed" label={isPayment ? 'Reviewed payment' : 'Reviewed action'} unmountClosed>
          {isPayment ? (
            <ConsentBlock operation={operation} node={node} decoded={null} />
          ) : (
            <KindConsent operation={operation} node={node} />
          )}
          {operation.error && <Mono size="sm" wrap>Error code: {operation.error.code}</Mono>}
        </Disclosure>
      </div>
      <ReviewDetails operation={operation} />
    </>
  );

  const paymentHash = review.payment_hash;
  return (
    <Flex direction="column" gap="md">
      {completedReceipt && <OperationReceipt operation={operation} />}
      {!completedReceipt && (
        <TitleRow>
          <StateWord state={outcomeLabel(operation)} />
          <Title>{`${OPERATION_NOUN[operation.request.kind]} operation`}</Title>
          <OperationAmount operation={operation} hideMissing />
          <span>Updated <UtcTime value={operation.updated_at} /></span>
        </TitleRow>
      )}
      {isPayment && node && paymentHash ? (
        <WorkLayout
          stacked={sheet !== null}
          main={main}
          mainWidth={READING_WIDTH}
          asideLabel="Node record"
          aside={<NodePaymentRecord nodeId={nodeId} paymentHash={paymentHash} />}
        />
      ) : (
        <Flex direction="column" gap="lg" style={{ maxInlineSize: READING_WIDTH }}>
          {main}
        </Flex>
      )}
      {!sheet && <Flex>
        <ButtonLink to="/nodes/$nodeId/operations" params={{ nodeId }} search={{}} size={size} variant="ghost">
          ‹ Operations
        </ButtonLink>
      </Flex>}
    </Flex>
  );
}
