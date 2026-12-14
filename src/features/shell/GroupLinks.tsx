import { styled } from '@jfrader/ui';
import { createLink } from '@tanstack/react-router';
import { TOUCH_TARGET } from '../../config';
import { NODE_DESTINATIONS, type DestinationGroup, type NodeDestination } from './nav-model';

const Row = styled.nav(({ theme }) => ({
  display: 'flex',
  gap: theme.space[1],
  paddingBlockEnd: '1px',
  borderBlockEnd: `1px solid ${theme.color.border}`,
  overflowX: 'auto',
  overflowY: 'hidden',
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
}));

const ItemAnchor = styled.a(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  minBlockSize: TOUCH_TARGET,
  paddingInline: theme.space[3],
  borderBlockEnd: '2px solid transparent',
  marginBlockEnd: '-1px',
  color: theme.color.textMuted,
  fontSize: theme.textSize.sm,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  '&[aria-current="page"]': { borderBlockEndColor: theme.color.accent, color: theme.color.text },
  '&:focus-visible': { outline: `2px solid ${theme.color.focusRing}`, outlineOffset: '-2px' },
}));

const Item = createLink(ItemAnchor);

function revealCurrent(link: HTMLAnchorElement | null) {
  link?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Phone only: the sibling destinations of a tab (Wallet: Payments, Invoices, On-chain). */
export function GroupLinks({ nodeId, destination, group }: {
  nodeId: string;
  destination: NodeDestination;
  group: DestinationGroup;
}) {
  return (
    <Row aria-label={group.label}>
      {group.items.map((key) => (
        <Item
          key={key}
          ref={key === destination ? revealCurrent : undefined}
          to={NODE_DESTINATIONS[key].to}
          params={{ nodeId }}
          activeOptions={{ exact: true, includeSearch: false }}
          aria-current={key === destination ? 'page' : undefined}
        >
          {NODE_DESTINATIONS[key].label}
        </Item>
      ))}
    </Row>
  );
}
