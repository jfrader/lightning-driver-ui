import { useState, type ReactNode } from 'react';
import { styled } from '@jfrader/ui';
import { useRouterState } from '@tanstack/react-router';
import { PageHeader } from '../../components/PageHeader';
import { PageHeaderActionsContext } from '../../components/page-header-context';
import { PagePendingBoundary } from '../../components/page-pending';
import { WorkLayout } from '../../components/WorkLayout';
import { NodeHeader } from '../nodes/NodeHeader';
import { FormerNodeHeader } from '../nodes/FormerNodeHeader';
import { pageIdentity, pageLoadingLabel, pageTitle } from './page-metadata';
import { useShellNode } from './use-shell-node';

const Region = styled.div(({ theme }) => ({ display: 'flex', flexDirection: 'column', gap: theme.space[4], minInlineSize: 0 }));
const ActionSlot = styled.div({ display: 'contents' });

export function ContentRegion({ children }: { children: ReactNode }) {
  const { nodeId, node, isFormerNode, pathname } = useShellNode();
  const route = useRouterState({ select: state => ({
    resolved: state.resolvedLocation?.pathname,
    loading: state.isLoading,
    selected: state.location.search.selected,
  }) });
  const pageKey = pageIdentity(pathname);
  const routePending = route.loading && (!route.resolved || pageKey !== pageIdentity(route.resolved));
  const title = pageTitle(pathname);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const header = title && <PageHeader title={title} level={nodeId ? 2 : 1} actions={<ActionSlot ref={setActions} data-page-header-actions />} />;
  return (
    <Region>
      {node && <NodeHeader node={node} />}
      {nodeId && isFormerNode && <FormerNodeHeader nodeId={nodeId} />}
      {header && <WorkLayout main={header} aside={null} asideLabel="" reserveAside={!!route.selected} />}
      <PageHeaderActionsContext value={routePending ? null : actions}>
        <PagePendingBoundary pageKey={pageKey} pending={routePending} label={pageLoadingLabel(pathname)}>
          {children}
        </PagePendingBoundary>
      </PageHeaderActionsContext>
    </Region>
  );
}
