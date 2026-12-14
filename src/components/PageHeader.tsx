import { useContext, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { styled } from '@jfrader/ui';
import { visuallyHidden } from './visually-hidden';
import { PageHeaderActionsContext } from './page-header-context';

export const HeaderRow = styled.div(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  alignItems: 'center',
  gap: theme.space[2],
  minInlineSize: 0,
  '&[data-redundant]': {
    position: 'relative',
    '& > :is(h1, h2)': visuallyHidden,
    '& > div': { gridColumn: 2 },
  },
}));

export const HeaderControls = styled.div(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: theme.space[2],
  minInlineSize: 0,
  maxInlineSize: '100%',
  marginInlineStart: 'auto',
  '&:empty, &:has(> [data-page-header-actions]:empty)': { display: 'none' },
}));

const Title = styled.h2(({ theme }) => ({
  margin: 0,
  fontSize: theme.textSize.xl,
  fontWeight: theme.fontWeight.semibold,
  minInlineSize: 0,
  overflowWrap: 'anywhere',
  '&:has(+ :empty, + * > [data-page-header-actions]:empty)': { gridColumn: '1 / -1' },
}));

interface PageHeaderProps {
  title: string;
  redundant?: boolean;
  actions?: ReactNode;
  actionsRef?: Ref<HTMLDivElement>;
  /** 1 on screens outside a node, which have no node heading above them. */
  level?: 1 | 2;
}

export function PageHeader({ title, redundant, actions, actionsRef, level = 2 }: PageHeaderProps) {
  return (
    <HeaderRow data-redundant={redundant || undefined}>
      <Title as={level === 1 ? 'h1' : 'h2'}>{title}</Title>
      <HeaderControls ref={actionsRef}>{actions}</HeaderControls>
    </HeaderRow>
  );
}

export function PageHeaderActions({ children }: { children: ReactNode }) {
  const target = useContext(PageHeaderActionsContext);
  return target ? createPortal(children, target) : null;
}
