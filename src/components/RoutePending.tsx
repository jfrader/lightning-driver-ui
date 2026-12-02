import { PagePending } from './page-pending';
import { useRouterState } from '@tanstack/react-router';
import { VisuallyHidden } from './VisuallyHidden';
import { isSheetRoute } from '../features/shell/page-metadata';

/**
 * Page code participates in the surrounding episode. Before authentication has produced a shell,
 * retain the standalone accessible bootstrap status.
 */
export function RoutePending() {
  const sheet = useRouterState({ select: state => isSheetRoute(state.location.pathname) });
  return (
    sheet ? <VisuallyHidden role="status">Loading</VisuallyHidden> : <PagePending />
  );
}
