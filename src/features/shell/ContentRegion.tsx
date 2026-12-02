import { useState, type ReactNode } from 'react';
import { styled } from '@jfrader/ui';
import { useRouterState } from '@tanstack/react-router';
import { nodeQueryOptions } from '../../api/node-queries';
import { useCachedQueryData } from '../../api/use-cached-query-data';
import { PageHeader } from '../../components/PageHeader';
import { PageHeaderActionsContext } from '../../components/page-header-context';
import { PagePendingBoundary } from '../../components/page-pending';
import { WorkLayout } from '../../components/WorkLayout';
import { NodeHeader } from '../nodes/NodeHeader';
import { FormerNodeHeader } from '../nodes/FormerNodeHeader';
import { pageIdentity, pageLoadingLabel, pageTitle } from './page-metadata';

const Region = styled.div(({ theme }) => ({ display: 'flex', flexDirection: 'column', gap: theme.space[4], minInlineSize: 0 }));
const ActionSlot = styled.div({ display: 'contents' });

export function ContentRegion({ children }: { children: ReactNode }) {
  const route = useRouterState({ select: state => ({
    pathname: state.location.pathname,
    resolved: state.resolvedLocation?.pathname,
    loading: state.isLoading,
    selected: state.location.search.selected,
  }) });
  const pageKey = pageIdentity(route.pathname);
  const routePending = route.loading && (!route.resolved || pageKey !== pageIdentity(route.resolved));
  const title = pageTitle(route.pathname);
  const nodeId = route.pathname.startsWith('/nodes/') ? route.pathname.split('/')[2] : null;
  const node = useCachedQueryData(nodeId ? nodeQueryOptions(nodeId).queryKey : null);
  const [actions, setActions] = useState<HTMLDivElement | null>(null);
  const header = title && <PageHeader title={title} level={nodeId ? 2 : 1} actions={<ActionSlot ref={setActions} data-page-header-actions />} />;
  return (
    <Region>
      {node && <NodeHeader node={node} />}
      {nodeId && node === null && <FormerNodeHeader nodeId={nodeId} />}
      {header && <WorkLayout main={header} aside={null} asideLabel="" reserveAside={!!route.selected} />}
      <PageHeaderActionsContext value={routePending ? null : actions}>
        <PagePendingBoundary pageKey={pageKey} pending={routePending} label={pageLoadingLabel(route.pathname)}>
          {children}
        </PagePendingBoundary>
      </PageHeaderActionsContext>
    </Region>
  );
}
