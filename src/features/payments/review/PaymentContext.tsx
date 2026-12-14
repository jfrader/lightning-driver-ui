import { styled } from '@jfrader/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { Balances, NodePolicy, Operation } from '../../../api/types';
import { ButtonLink } from '../../../components/ButtonLink';
import { DetailList } from '../../../components/DetailList';
import { Disclosure } from '../../../components/Disclosure';
import { Section } from '../../../components/Section';
import { formatInteger } from '../../../lib/money';
import { publicPolicyQueryOptions } from '../../auth/queries';
import { Amount } from '../../display/Amount';
import { AmountRange } from '../../display/AmountRange';
import { Stale } from '../../display/StateWord';
import { useAuthMethod } from '../../auth/use-auth-method';
import { REAUTH_LABEL } from '../../nodes/labels';
import { isInFlight } from '../../operations/labels';
import { useOperationList } from '../../operations/use-operation-list';
import { useControlSize } from '../../shell/use-shell-layout';

const Note = styled.p(({ theme }) => ({ margin: 0, marginBlockEnd: theme.space[3], fontSize: theme.textSize.sm }));

interface PaymentContextProps {
  operation: Operation;
  policy: NodePolicy;
  balances: Balances;
}

export function PaymentContext({ operation, policy, balances }: PaymentContextProps) {
  const size = useControlSize();
  const nodeId = operation.node_id;
  const reauth = useSuspenseQuery(publicPolicyQueryOptions).data.reauth;
  const method = useAuthMethod();
  const unresolved = useOperationList(nodeId, { state: 'nonterminal', kind: 'pay_invoice' });
  const others = (unresolved.data?.items ?? []).filter(
    (item) => item.id !== operation.id && item.request.kind === 'pay_invoice' && isInFlight(item.state),
  );

  return (
    <>
      <Disclosure value="policy" label="Policy limits">
        <DetailList
          items={[
            {
              label: 'Payment amount limit',
              stacked: true,
              value: <AmountRange bounds={policy.pay_invoice_msat} unit="msat" />,
            },
            {
              label: 'Highest allowed fee cap',
              numeric: true,
              value: <Amount value={policy.max_routing_fee_msat} unit="msat" />,
            },
            { label: 'Confirmation', numeric: true, value: REAUTH_LABEL[method][reauth.mode] },
            {
              label: 'Channel spendable',
              numeric: true,
              value: <>{balances.stale && <Stale />} <Amount value={balances.channel_spendable_msat} unit="msat" /></>,
            },
          ]}
        />
      </Disclosure>
      {others.length > 0 && (
        <Section title="Unresolved">
          <Note>
            {others.length === 1
              ? 'Another payment on this node has no final outcome.'
              : `${formatInteger(BigInt(others.length))} other payments on this node have no final outcome.`}
          </Note>
          <ButtonLink
            to="/nodes/$nodeId/operations"
            params={{ nodeId }}
            search={{ state: 'nonterminal', kind: 'pay_invoice' }}
            size={size}
            variant="outline"
          >
            View operations
          </ButtonLink>
        </Section>
      )}
    </>
  );
}
