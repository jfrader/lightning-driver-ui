import { PagePending } from './page-pending';
import { useRouterState } from '@tanstack/react-router';
import { VisuallyHidden } from './VisuallyHidden';
import { pageIdentity } from '../features/shell/page-metadata';

/**
 * Page code participates in the surrounding episode. Before authentication has produced a shell,
 * retain the standalone accessible bootstrap status.
 */
export function RoutePending() {
  const page = useRouterState({ select: state => pageIdentity(state.location.pathname) === state.location.pathname });
  return (
    page ? <PagePending /> : <VisuallyHidden role="status">Loading</VisuallyHidden>
  );
}
