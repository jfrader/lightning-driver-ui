import { Button as UiButton, type ButtonProps } from '@jfrader/ui';
import { vars as theme } from '@jfrader/tokens/vars';

// Scope the library's solid accent palette to the button, including its hover state.
const primary = {
  '--ui-color-accent': theme.color.text,
  '--ui-color-accent-contrast': theme.color.bg,
  '--ui-color-accent-hover': theme.color.textMuted,
  '[inert] &, [data-retained="true"] &': {
    '--ui-color-accent': theme.color.surfaceHover,
    '--ui-color-accent-contrast': theme.color.textMuted,
  },
};

export function Button({ sx, ...props }: ButtonProps) {
  const isPrimary = props.tone === 'accent' && (props.variant ?? 'solid') === 'solid';
  return <UiButton {...props} sx={isPrimary ? [primary, sx] : sx} />;
}
