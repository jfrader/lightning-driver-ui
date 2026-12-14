import { useEffect, useMemo, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { styled } from '@jfrader/ui';
import { TABLE_QUERY, TAB_BAR_HEIGHT } from '../config';
import { Widget } from '../features/overview/Widget';
import { useControlSize } from '../features/shell/use-shell-layout';
import { useMediaQuery } from '../lib/use-media-query';
import { Button } from './Button';
import { ErrorNotice } from './ErrorNotice';
import { InspectorLayout } from './InspectorLayout';
import { PagedList } from './PagedList';
import { LocalPending } from './PendingRegion';
import type { ResourceColumn } from './ResourceList';
import { RowBody, RowLine } from './RowLayout';
import { ROW_PRIMARY_LINK } from './row-link';
import { Section } from './Section';
import { TextLink } from './TextLink';
import { VisuallyHidden } from './VisuallyHidden';

const Records = styled.div(({ theme }) => ({
  minInlineSize: 0,
  '& [data-row-primary]': { color: theme.color.text, display: 'inline-flex', flexDirection: 'column' },
  '& li:has([data-row-primary])': { paddingInline: theme.space[3] },
  '& :is(tr,li):has([data-row-primary][aria-current])': {
    backgroundColor: theme.color.accentSoft,
    boxShadow: `inset ${theme.space[1]} 0 ${theme.color.accent}`,
    '@media (forced-colors: active)': { borderInlineStart: 'solid Highlight' },
  },
  [`@media not all and ${TABLE_QUERY}`]: {
    '& li [data-row-primary]': { whiteSpace: 'normal', maxInlineSize: '100%' },
    '& aside': {
      blockSize: '55dvh',
      overflowY: 'auto',
      scrollMarginBlockEnd: `calc(${TAB_BAR_HEIGHT} + env(safe-area-inset-bottom))`,
      backgroundColor: theme.color.surfaceRaised,
      borderBlockStart: `1px solid ${theme.color.borderStrong}`,
      borderRadius: theme.radius.md,
      padding: theme.space[3],
    },
  },
}));

interface RecordLinkProps {
  from: `/nodes/$nodeId/${'invoices' | 'payments' | 'onchain' | 'peers' | 'channels'}`;
  record: string;
  id: string;
  children: ReactNode;
}

export function RecordLink({ from, record, id, children }: RecordLinkProps) {
  return (
    <TextLink
      from={from}
      search={previous => ({ ...previous, selected: id })}
      {...ROW_PRIMARY_LINK}
      resetScroll={false}
    >
      {children}
      <VisuallyHidden>{` (Open ${record} ${id.slice(0, 8)})`}</VisuallyHidden>
    </TextLink>
  );
}

export interface RecordColumns<T> {
  identity: ResourceColumn<T>;
  state: ResourceColumn<T>;
  primary: ResourceColumn<T>;
  secondary?: ResourceColumn<T>[];
  /** Preserve the phone sort menu's keyboard order independently of desktop column positions. */
  sortOrder?: readonly string[];
}

function rowLayout<T>({ identity, state, primary, secondary = [], sortOrder }: RecordColumns<T>, table: boolean) {
  const columns = [identity, state, primary, ...secondary];
  if (!table && sortOrder) columns.sort((a, b) => sortOrder.indexOf(a.id) - sortOrder.indexOf(b.id));
  return {
    columns,
    renderRow: (item: T) => (
      <RowBody gap="md">
        <RowLine align="center">{identity.cell(item)}{state.cell(item)}</RowLine>
        {primary.cell(item)}
        {secondary.map(column => (
          <RowLine key={column.id}>{column.header}{column.cell(item)}</RowLine>
        ))}
      </RowBody>
    ),
  };
}

type Snapshot<T> = Omit<ComponentProps<typeof PagedList<T>>, 'columns' | 'renderRow'>;
interface RecordListProps<T> extends Snapshot<T> {
  header?: ReactNode;
  toolbar?: ReactNode;
  record: string;
  selected?: string;
  onDismiss: () => void;
  dismissLink?: ReactNode;
  fields: RecordColumns<T>;
  detail: (row: T) => ReactNode;
  title: (row: T) => string;
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const target = event.target;
  if (!(target instanceof HTMLAnchorElement) || !target.matches('[data-row-primary]')) return;
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('[data-row-primary]'));
  links[links.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
}

/** The link in the identity column owns navigation; the URL alone chooses the detail. */
export function RecordList<T>({
  header, toolbar, record, selected, onDismiss, dismissLink, fields, detail, title, ...list
}: RecordListProps<T>) {
  const size = useControlSize();
  const table = useMediaQuery(TABLE_QUERY);
  const layout = useMemo(() => rowLayout(fields, table), [fields, table]);
  useEffect(() => {
    if (!selected) return;
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[aria-modal="true"], [aria-expanded="true"][role="combobox"]')) return;
      onDismiss();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selected, onDismiss]);
  const { query, getRowId } = list;
  const row = selected && query.data?.items.find(item => getRowId(item) === selected);
  const close = dismissLink ?? <Button variant="ghost" size={size} onClick={onDismiss}>Hide</Button>;
  const inspector = selected ? (
    <Section key={selected} title={row ? title(row) : `Selected ${record}`} action={close}>
      {query.isPending ? <LocalPending label={`Loading ${record}…`} /> : (
        <>
          {query.isError && <ErrorNotice error={query.error} stale={!!row} onRetry={() => void query.refetch()} />}
          {row ? <Widget name={record}>{detail(row)}</Widget> : !query.isError && <p>This {record} is not on the loaded page.</p>}
        </>
      )}
    </Section>
  ) : null;
  return (
    <Records onKeyDown={moveFocus}>
      <InspectorLayout
        header={header}
        inspectorLabel={`Selected ${record}`}
        inspector={inspector}
        selected={selected}
        list={
          <>
            {toolbar}
            <PagedList {...list} {...layout} />
          </>
        }
      />
    </Records>
  );
}
