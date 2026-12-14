import { styled } from '@jfrader/ui';
import { createLink } from '@tanstack/react-router';
import type { ComponentProps } from 'react';

const Anchor = styled.a(({ theme }) => ({
  color: theme.color.accentText,
  textDecoration: 'underline',
  textUnderlineOffset: theme.space[1],
  borderRadius: theme.radius.sm,
}));

/** Inline router link in body text. */
export const TextLink = createLink(({ className = '', ...props }: ComponentProps<'a'>) => (
  <Anchor {...props} className={`app-focus ${className}`} />
));
