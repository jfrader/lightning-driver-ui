import { Flex } from '@jfrader/ui';
import { getRouteApi } from '@tanstack/react-router';
import { FleetList } from './FleetList';

const route = getRouteApi('/_authed/fleet');

export function FleetPage() {
  const { cursor } = route.useSearch();
  const navigate = route.useNavigate();
  return (
    <Flex direction="column" gap="md">
      <FleetList cursor={cursor} onPage={(next) => void navigate({ search: { cursor: next } })} />
    </Flex>
  );
}
