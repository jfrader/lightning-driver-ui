import { lazy, useContext } from 'react';
import { Button, Flex, styled } from '@jfrader/ui';
import { BitcoinOverview } from '../../app/lazy-screens';
import { Disclosure } from '../../components/Disclosure';
import { OverlayInvokerContext } from '../../components/overlay-invoker-context';
import { Section } from '../../components/Section';
import { TextLink } from '../../components/TextLink';
import { ASIDE_WIDTH, SHELL_QUERY, STRIP_HEIGHT, TAB_BAR_CLEARANCE, TOUCH_TARGET } from '../../config';
import { formatInteger } from '../../lib/money';
import { StateWord } from '../display/StateWord';
import { AttentionList } from '../overview/AttentionList';
import { QuickActions } from '../overview/QuickActions';
import { Widget } from '../overview/Widget';
import { surfacesFor } from '../shell/nav-model';
import { useDesktopShell } from '../shell/use-shell-layout';
import { NODE_STATUS } from './labels';
import { useCurrentNode } from './use-current-node';

const BalanceGroups = lazy(() => import('../overview/BalanceGroups').then(m => ({ default: m.BalanceGroups })));
const ChannelSample = lazy(() => import('../overview/ChannelSample').then(m => ({ default: m.ChannelSample })));
const FeeRates = lazy(() => import('../overview/FeeRates').then(m => ({ default: m.FeeRates })));
const FleetHealth = lazy(() => import('../overview/FleetHealth').then(m => ({ default: m.FleetHealth })));
const NodeContext = lazy(() => import('../overview/NodeContext').then(m => ({ default: m.NodeContext })));
const PaymentLifecycle = lazy(() => import('../overview/PaymentLifecycle').then(m => ({ default: m.PaymentLifecycle })));
const RecentActivity = lazy(() => import('../overview/RecentActivity').then(m => ({ default: m.RecentActivity })));

const Overview = styled.div(({ theme }) => ({
  display: 'flex', flexDirection: 'column', gap: theme.space[2], overflowWrap: 'anywhere',
  '& a:not([data-ui])': { display: 'inline-flex', alignItems: 'center', minBlockSize: TOUCH_TARGET },
  [`@media ${SHELL_QUERY}`]: {
    '& :is(a, button, input, #lifecycle)': { scrollMarginBlockStart: `calc(${STRIP_HEIGHT} + ${TAB_BAR_CLEARANCE})` },
  },
}));

const HeaderLine = styled(Flex)(({ theme }) => ({
  [`@media not all and ${SHELL_QUERY}`]: {
    '& > button': { paddingInline: theme.space[2] },
  },
}));

const Pair = styled.div(({ theme }) => ({
  display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: theme.space[6],
  '& > *': { minInlineSize: 0, flex: `1 1 ${ASIDE_WIDTH}`, overflowWrap: 'anywhere' },
  '& > :first-child': { flex: `2 1 calc(2 * ${ASIDE_WIDTH} - ${theme.space[6]})` },
}));

export function NodeOverviewPage() {
  const node = useCurrentNode();
  const desktop = useDesktopShell();
  const palette = useContext(OverlayInvokerContext);
  if (node.kind === 'bitcoin') return <BitcoinOverview />;
  const surfaces = surfacesFor(node);
  const operations = surfaces.includes('operations');
  return (
    <Overview key={node.id}>
      {!desktop && (
        <HeaderLine align="center" gap="sm" justify="between">
          <Flex wrap align="center" gap="sm">
            <StateWord state={NODE_STATUS[node.status.status]} />
            {operations && node.unresolved_operation_count !== '0' && (
              <TextLink to="/nodes/$nodeId/operations" params={{ nodeId: node.id }} search={{ state: 'nonterminal' }}>
                Unresolved operations: {formatInteger(BigInt(node.unresolved_operation_count))}
              </TextLink>
            )}
          </Flex>
          {palette && <Button variant="ghost" size="lg" onClick={palette.openPalette}>Go to</Button>}
        </HeaderLine>
      )}
      <HeaderLine wrap align="center" gap="sm" justify={desktop ? 'start' : 'end'}>
        <QuickActions node={node} />
      </HeaderLine>
      <Section title="Balances">
        <Widget name="balances"><BalanceGroups nodeId={node.id} /></Widget>
      </Section>
      {surfaces.includes('channels') && (
        <Disclosure value="channels" label="Channel liquidity" unmountClosed>
          <Widget name="channels"><ChannelSample nodeId={node.id} /></Widget>
        </Disclosure>
      )}
      {operations && <Widget name="attention"><AttentionList nodeId={node.id} /></Widget>}
      <Pair>
        <Section title="Recent activity">
          <Widget name="activity"><RecentActivity node={node} /></Widget>
        </Section>
        {(operations || surfaces.includes('payments')) && (
          <Section title="Payment lifecycle">
            <Widget name="payment"><PaymentLifecycle node={node} /></Widget>
          </Section>
        )}
      </Pair>
      <Pair>
        <Flex direction="column" gap="md">
          <Section title="Fee estimates">
            <Widget name="fees"><FeeRates node={node} /></Widget>
          </Section>
          <Section title="Mempool">
            Mempool unavailable on this node · <TextLink to="/fleet">Find a Bitcoin node</TextLink>
          </Section>
        </Flex>
        <Section title="Fleet health">
          <Widget name="fleet"><FleetHealth /></Widget>
        </Section>
      </Pair>
      <Disclosure value="node" label="Node details and policy" unmountClosed>
        <Widget name="node details"><NodeContext node={node} /></Widget>
      </Disclosure>
    </Overview>
  );
}
