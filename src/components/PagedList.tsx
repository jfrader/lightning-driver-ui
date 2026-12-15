import { createContext, useContext, useState, type ComponentProps } from 'react';
import { Alert, Button, EmptyState, Flex } from '@jfrader/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorCode } from '../api/errors';
import type { PageMeta } from '../api/types';
import { ErrorNotice } from './ErrorNotice';
import { Freshness } from './Freshness';
import { PendingRegion } from './PendingRegion';
import { ResourceList } from './ResourceList';
import { useControlSize } from '../features/shell/use-shell-layout';

type ListProps<T> = Omit<ComponentProps<typeof ResourceList<T>>, 'rows'>;

interface PagedListProps<T> extends ListProps<T> {
  identity: string;
  query: UseQueryResult<PageMeta & { items: T[] }>;
  emptyTitle: string;
  cursor: string | undefined;
  onCursor: (cursor: string | undefined) => void;
}

// The retained snapshot keeps its old props; its pager needs the live request state.
const ListPending = createContext(false);

/** Loading, error, expired-cursor, empty and populated states of one node list snapshot. */
export function PagedList<T>({ identity, ...props }: PagedListProps<T>) {
  const { isPending, isFetching } = props.query;
  return (
    <ListPending value={isPending}>
      <PendingRegion mode="local" identity={identity} pending={isPending} refreshing={isFetching} label={`Loading ${props.caption.toLowerCase()}…`}>
        {!isPending && <ListSnapshot key={props.cursor} {...props} />}
      </PendingRegion>
    </ListPending>
  );
}

function ListSnapshot<T>({ query, emptyTitle, cursor, onCursor, ...list }: Omit<PagedListProps<T>, 'identity'>) {
  const size = useControlSize();
  const pending = useContext(ListPending);
  const [requested, setRequested] = useState(false);
  const disabled = pending || requested;
  const pageButton = (label: string, target?: string) => (
    <Button
      size={size}
      variant="outline"
      disabled={disabled}
      aria-disabled={disabled}
      sx={disabled && { borderStyle: 'dashed' }}
      onClick={() => {
        setRequested(true);
        onCursor(target);
      }}
    >
      {label}
    </Button>
  );
  if (query.isError) {
    if (errorCode(query.error) === 'cursor_expired') {
      return <Alert tone="info" title="This list expired">{pageButton('Load first page')}</Alert>;
    }
    if (!query.data) return <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />;
  }
  const page = query.data;
  if (!page) return null;
  return (
    <Flex direction="column" gap="md">
      {query.isError && <ErrorNotice error={query.error} stale onRetry={() => void query.refetch()} />}
      {page.items.length === 0 ? (
        <EmptyState variant="inline" title={emptyTitle} />
      ) : (
        <ResourceList<T> {...list} rows={page.items} />
      )}
      {page.truncated && <Alert tone="warning" title="List is incomplete" />}
      <Flex wrap gap="sm" align="center" justify="between">
        <Freshness observedAt={page.observed_at} stale={page.stale} />
        <Flex wrap gap="sm">
          {cursor && pageButton('First page')}
          {page.next_cursor !== null && pageButton('Next page', page.next_cursor)}
        </Flex>
      </Flex>
    </Flex>
  );
}
