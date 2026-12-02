import { destinationOf, GLOBAL_DESTINATIONS, NODE_DESTINATIONS } from './nav-model';

/** Sheet paths share their parent page episode; query/search changes are local work. */
export function pageIdentity(pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'nodes') return pathname;
  if (parts[2] === 'operations' || parts[2] === 'watchtower') return pathname;
  return `/${parts.slice(0, 3).join('/')}`;
}

export function isSheetRoute(pathname: string): boolean {
  return pageIdentity(pathname) !== pathname;
}

export function pageTitle(pathname: string): string | null {
  if (pathname === '/') return 'Choose a node';
  if (pathname === GLOBAL_DESTINATIONS.fleet.to) return GLOBAL_DESTINATIONS.fleet.label;
  if (pathname === GLOBAL_DESTINATIONS.more.to) return GLOBAL_DESTINATIONS.more.label;
  const destination = destinationOf(pathname);
  if (!destination || destination === 'overview') return null;
  if (destination === 'operations' && pathname.split('/').filter(Boolean).length > 3) return 'Operation';
  return NODE_DESTINATIONS[destination].label;
}

export function pageLoadingLabel(pathname: string): string {
  const destination = destinationOf(pathname);
  const title = pageTitle(pathname) ?? (destination ? NODE_DESTINATIONS[destination].label : 'page');
  return `Loading ${title.toLowerCase()}…`;
}
