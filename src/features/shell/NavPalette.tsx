import { CommandPalette, Kbd, styled, type CommandPaletteItemRecord } from '@jfrader/ui';
import { vars as theme } from '@jfrader/tokens/vars';
import { useRef, useState, type ComponentProps } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { fleetQueryOptions } from '../../api/node-queries';
import { keysOf } from '../../lib/guards';
import { capabilityBlock, capabilityReasonText, nodeChoiceLabel } from '../nodes/labels';
import { useConfirmInFlight } from '../operations/confirming';
import { FORM_DESTINATIONS } from './form-destinations';
import { ACTION_SURFACES, GLOBAL_DESTINATIONS, NODE_DESTINATIONS, surfacesFor } from './nav-model';
import { useShellNode } from './use-shell-node';
import { SHELL_QUERY, TOUCH_TARGET } from '../../config';
import { useDesktopShell } from './use-shell-layout';
import { createCommandFilter, rankCommands } from './command-ranking';
import { useInspectorCommand } from './use-inspector-command';

const Hints = styled.div({
  display: 'none',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: theme.space[2],
  padding: `${theme.space[2]} ${theme.space[4]}`,
  borderBlockStart: `1px solid ${theme.color.border}`,
  fontSize: theme.textSize.xs,
  color: theme.color.textMuted,
  [`@media ${SHELL_QUERY}`]: {
    '[role="listbox"]:has([aria-selected="true"]) ~ &': { display: 'flex' },
  },
});

function PaletteItem(props: ComponentProps<typeof CommandPalette.Item>) {
  return <CommandPalette.Item {...props} tabIndex={props.disabled ? undefined : -1} />;
}

function PaletteContent({ children, ...props }: ComponentProps<typeof CommandPalette.Content>) {
  return (
    <CommandPalette.Content {...props} onKeyDown={event => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'input, [role="option"][tabindex]:not([hidden])',
      ));
      const index = stops.findIndex(stop => stop === event.target);
      stops.at(event.shiftKey ? index - 1 : (index + 1) % stops.length)?.focus();
    }}>
      {children}
      <Hints aria-hidden="true">
        <Kbd>↑↓</Kbd> Navigate
        <Kbd>Enter</Kbd> Open
        <Kbd>Esc</Kbd> Close
      </Hints>
    </CommandPalette.Content>
  );
}

interface NavPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recency: { values: Map<string, number>; sequence: number };
}

/**
 * Ctrl/⌘-K: a closed list of destinations, form openings and node switches. Every item only
 * navigates; nothing here creates, authorizes or confirms an operation.
 */
export function NavPalette({ open, onOpenChange, recency }: NavPaletteProps) {
  const desktop = useDesktopShell();
  const navigate = useNavigate();
  const selected = useRef(false);
  const [query, setQuery] = useState('');
  const destination = { replace: true, state: { paletteEntry: false } } as const;
  const { nodeId, node } = useShellNode();
  const context = useInspectorCommand(node);
  const fleet = useQuery(fleetQueryOptions());
  const switchLocked = useConfirmInFlight();

  const items: (CommandPaletteItemRecord & { label: string; current?: () => boolean; run: () => void })[] = [];
  // Forms first: the palette is a shortcut to act, not only to navigate. On an empty query the
  // operator should see Pay invoice / Create invoice before a list of destinations.
  if (nodeId !== null && node) {
    const forms = context ? [...FORM_DESTINATIONS, context] : FORM_DESTINATIONS;
    for (const form of forms.filter(
      (form) => node.kind === 'lightning' && surfacesFor(node).includes(ACTION_SURFACES[form.capability]),
    )) {
      const block = capabilityBlock(node, form.capability);
      const reason = block ? capabilityReasonText(block, node) : 'disabledReason' in form ? form.disabledReason : null;
      items.push({
        value: `form-${form.capability}`,
        label: reason ? `${form.label} ${reason}` : form.label,
        group: 'Open form',
        keywords: form.keywords,
        disabled: reason !== null,
        current: 'current' in form ? form.current : undefined,
        run: () => void navigate({
          ...destination, to: form.to, params: { nodeId, ...('params' in form ? form.params : {}) },
          search: (previous) => ({ ...previous, palette: undefined }),
        }),
      });
    }
  }
  if (nodeId !== null) {
    for (const key of node ? surfacesFor(node) : (['operations'] as const)) {
      const { label, to } = NODE_DESTINATIONS[key];
      items.push({
        value: `go-${key}`,
        label,
        group: 'Go to',
        run: () => void navigate({ ...destination, to, params: { nodeId }, search: {} }),
      });
    }
    if (!node || surfacesFor(node).includes('operations'))
      items.push({
        value: 'go-unresolved',
        label: 'Unresolved operations',
        group: 'Go to',
        keywords: 'unknown pending',
        run: () =>
          void navigate({ ...destination, to: '/nodes/$nodeId/operations', params: { nodeId }, search: { state: 'nonterminal' } }),
      });
  }
  for (const key of keysOf(GLOBAL_DESTINATIONS)) {
    const { label, to, keywords } = GLOBAL_DESTINATIONS[key];
    items.push({ value: `go-${key}`, label, group: 'Go to', keywords, run: () => void navigate({ ...destination, to, search: {} }) });
  }
  for (const other of fleet.data?.items ?? []) {
    if (other.id === nodeId) continue;
    items.push({
      value: `node-${other.id}`,
      label: nodeChoiceLabel(other),
      group: 'Switch node',
      disabled: switchLocked,
      run: () => void navigate({ ...destination, to: '/nodes/$nodeId', params: { nodeId: other.id }, search: {} }),
    });
  }
  items.push({
    value: 'node-all',
    label: 'All nodes',
    group: 'Switch node',
    disabled: switchLocked,
    run: () => void navigate({ ...destination, to: '/fleet', search: {} }),
  });
  const ranked = rankCommands(items, query, recency.values);
  // Re-register the collection when its order changes; retained floating-list indices otherwise
  // follow the old order. Keep the input mounted so typing and focus remain uninterrupted.
  const resultOrderKey = JSON.stringify([context?.params, ...ranked.map((item) => item.value)]);

  return (
    <CommandPalette
      label="Go to"
      placeholder="Find a command"
      emptyMessage="No matching destination"
      items={ranked}
      filter={createCommandFilter(items)}
      open={open}
      onOpenChange={(next) => { if (!selected.current) onOpenChange(next); }}
      onSelect={(item) => {
        if (item.disabled || item.current?.() === false) return;
        recency.values.set(item.value, ++recency.sequence);
        selected.current = true;
        item.run();
      }}
      slots={{ content: PaletteContent, item: PaletteItem }}
      slotProps={{
        content: { sx: { '& > div': { borderColor: theme.color.borderStrong, boxShadow: theme.shadow.overlay } } },
        input: {
          onChange: (event) => setQuery(event.currentTarget.value),
          sx: {
            blockSize: 'auto',
            minBlockSize: theme.space[12],
            paddingBlock: theme.space[2],
            backgroundColor: theme.color.surface,
            borderBlockEndColor: theme.color.border,
          },
        },
        group: { sx: {
          '& > :first-child': {
            paddingBlockStart: theme.space[3],
            paddingInline: theme.space[3],
            fontWeight: theme.fontWeight.semibold,
          },
        } },
        item: { className: 'app-focus', onKeyDown: event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.currentTarget.click();
          }
        }, sx: {
          minBlockSize: desktop ? `calc(${theme.space[8]} + ${theme.space[1]})` : TOUCH_TARGET,
          paddingInline: theme.space[3],
          '&[aria-disabled="true"]': { opacity: 1, color: theme.color.textMuted },
          '&[aria-selected="true"]:not([aria-disabled="true"])': {
            backgroundColor: theme.color.accentSoft,
            boxShadow: `inset ${theme.space[1]} 0 ${theme.color.accent}`,
            fontWeight: theme.fontWeight.semibold,
            '@media (forced-colors: none)': { '&:not(:focus-visible)': { outline: 'none' } },
          },
        } },
        list: { key: resultOrderKey, sx: { maxBlockSize: 'min(60dvh, 520px)', scrollbarWidth: 'thin', paddingInline: theme.space[2] } },
        empty: { sx: { paddingBlock: theme.space[8], overflowWrap: 'anywhere', overflow: 'auto' } },
      }}
    />
  );
}
