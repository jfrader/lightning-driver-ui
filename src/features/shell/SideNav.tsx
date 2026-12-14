import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { styled, type NavigationGroupRecord } from '@jfrader/ui';
import { Mono } from '../../components/text';
import { useRouter } from '@tanstack/react-router';
import { RouterNavigation } from '../../components/RouterNavigation';
import { formatInteger, parseWireDecimal } from '../../lib/money';
import { keysOf } from '../../lib/guards';
import { DESTINATION_GROUPS, groupsFor, GLOBAL_DESTINATIONS, NODE_DESTINATIONS, type NodeDestination } from './nav-model';
import { useShellNode } from './use-shell-node';

const RailBody = styled.div(({ theme }) => ({
  flex: 1,
  minBlockSize: theme.space[12],
  overflowY: 'auto',
  paddingBlock: theme.space[4],
  paddingInline: theme.space[2],
  '& [data-ui="navigation-group-label"]': {
    textTransform: 'none',
    letterSpacing: 'normal',
    color: theme.color.textSubtle,
  },
  '& [data-ui="navigation-item"]': {
    boxSizing: 'border-box',
    minBlockSize: `calc(${theme.space[8]} + ${theme.space[1]})`,
    paddingBlock: theme.space[1],
    color: theme.color.text,
    '&[aria-current="page"]': {
      boxShadow: `inset ${theme.space[1]} 0 ${theme.color.accent}`,
      fontWeight: theme.fontWeight.semibold,
      '@media (forced-colors: none)': { color: theme.color.text },
    },
  },
}));

const Label = styled.span(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  inlineSize: '100%',
  gap: theme.space[2],
}));

/** The unresolved count keeps the machine rule and takes the warning tone. */
const Count = styled(Mono)(({ theme }) => ({ color: theme.color.warning, overflowWrap: 'anywhere' }));

/** Grouped node sections, then global destinations. */
export function SideNav() {
  const router = useRouter();
  const { nodeId, node, destination, pathname } = useShellNode();
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    body.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [pathname, node?.id]);
  const unresolved = node ? parseWireDecimal(node.unresolved_operation_count) : 0n;

  const label = (key: NodeDestination): ReactNode => {
    const text = NODE_DESTINATIONS[key].label;
    if (key !== 'operations' || unresolved === 0n) return text;
    return (
      <Label>
        {text}
        <Count size="xs" aria-label={`${formatInteger(unresolved)} unresolved`}>{formatInteger(unresolved)}</Count>
      </Label>
    );
  };

  const nodeGroups: NavigationGroupRecord[] =
    nodeId === null
      ? []
      : (node ? groupsFor(node) : DESTINATION_GROUPS.filter((group) => group.key === 'records')).map((group) => ({
          key: group.key,
          label: group.label,
          items: group.items.map((key) => ({
            key,
            label: label(key),
            href: router.buildLocation({ to: NODE_DESTINATIONS[key].to, params: { nodeId } }).href,
            active: key === destination,
          })),
        }));
  const groups = [
    ...nodeGroups,
    {
      key: 'global',
      items: keysOf(GLOBAL_DESTINATIONS).map((key) => {
        const { label, to } = GLOBAL_DESTINATIONS[key];
        const href = router.buildLocation({ to }).href;
        return { key, label, href, active: pathname === href };
      }),
    },
  ];

  return (
    <RailBody ref={body}>
      <RouterNavigation label="Node sections" groups={groups} />
    </RailBody>
  );
}
