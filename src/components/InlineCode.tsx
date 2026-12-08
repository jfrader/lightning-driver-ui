import { styled } from '@jfrader/ui';
import { mono } from './text-rule';

export const InlineCode = styled.code(({ theme }) => ({
  ...mono({ theme }),
  fontSize: theme.textSize.sm,
  overflowWrap: 'anywhere',
  minInlineSize: 0,
}));
