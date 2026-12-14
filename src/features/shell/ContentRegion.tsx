import { useState, type ReactNode } from 'react';
import { styled } from '@jfrader/ui';
import { useRouterState } from '@tanstack/react-router';
import { PageHeader } from '../../components/PageHeader';
import { PageHeaderActionsContext } from '../../components/page-header-context';
import { PagePendingBoundary } from '../../components/page-pending';
import { WorkLayout } from '../../components/WorkLayout';
import { NodeHeader } from '../nodes/NodeHeader';
import { FormerNodeHeader } from '../nodes/FormerNodeHeader';
import { GroupLinks } from './GroupLinks';
import { groupOf, NODE_DESTINATIONS } from './nav-model';
import { pageIdentity, pageLoadingLabel, pageTitle } from './page-metadata';
import { usePhoneFocusClearance } from './use-shell-layout';
import { useShellNode } from './use-shell-node';

const Region = styled.div(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.space[4],
  minInlineSize: 0,
  position: 'relative',
  '& > [data-redundant]:has([data-page-header-actions]:empty)': { position: 'absolute', insetInline: 0 },
}));
const ActionSlot = styled.div({ display: 'contents' });

export function ContentRegion({ children, phone }: { children: ReactNode; phone: boolean }) {
  const { nodeId, node, destination, isFormerNode, pathname } = useShellNode();
  const route = useRouterState({ select: state => ({
    resolved: state.resolvedLocation?.pathname,
    loading: state.isLoading,
    selected: state.location.search.selected,
  }) });
  const pageKey = pageIdentity(pathname);
  const routePending = route.loading && (!route.resolved || pageKey !== pageIdentity(route.resolved));
  const title = pageTitle(pathname);
  usePhoneFocusClearance();
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const group = phone && destination ? groupOf(destination, node) : null;
  const siblings = nodeId && destination && group?.label && group.items.length > 1
    ? <GroupLinks nodeId={nodeId} destination={destination} group={group} /> : null;
  const header = title && (
    <PageHeader title={title} level={nodeId ? 2 : 1}
      redundant={!!siblings && !!destination && title === NODE_DESTINATIONS[destination].label}
      actions={<ActionSlot ref={setActions} data-page-header-actions />} />
  );
  return (
    <Region>
      {siblings}
      {node && <NodeHeader node={node} />}
      {nodeId && isFormerNode && <FormerNodeHeader nodeId={nodeId} />}
      {phone ? header : header && <WorkLayout main={header} aside={null} asideLabel="" reserveAside={!!route.selected} />}
      <PageHeaderActionsContext value={routePending ? null : actions}>
        <PagePendingBoundary pageKey={pageKey} pending={routePending} label={pageLoadingLabel(pathname)}>
          {children}
        </PagePendingBoundary>
      </PageHeaderActionsContext>
    </Region>
  );
}
