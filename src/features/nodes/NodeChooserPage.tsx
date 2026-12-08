import { Flex } from '@jfrader/ui';
import { lazy, Suspense } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { PagePending } from '../../components/page-pending';

const FleetList = lazy(() => import('./FleetList').then((module) => ({ default: module.FleetList })));

const route = getRouteApi('/_authed/');

/** Landing when no remembered node is valid: the operator picks one explicitly. */
export function NodeChooserPage() {
  const { cursor } = route.useSearch();
  const navigate = route.useNavigate();
  return (
    <Flex direction="column" gap="md">
      <Suspense fallback={<PagePending />}>
        <FleetList cursor={cursor} onPage={(next) => void navigate({ search: { cursor: next } })} />
      </Suspense>
    </Flex>
  );
}
