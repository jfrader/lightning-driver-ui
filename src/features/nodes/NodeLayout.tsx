import { ConfiguredNodeLayout } from './ConfiguredNodeLayout';
import { Outlet } from '@tanstack/react-router';
import { useNodeLookup } from './use-current-node';

/** Configured nodes get the full workspace; former nodes only their operation history. */
export function NodeLayout() {
  const { node } = useNodeLookup();
  return node ? <ConfiguredNodeLayout node={node} /> : <Outlet />;
}
