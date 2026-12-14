import type { ComponentPropsWithRef } from 'react';
import { Pill } from '@jfrader/ui';
import { Button } from '../../components/Button';
import { wrappingControlText } from '../../components/control-styles';
import { useControlSize } from './use-shell-layout';

export function LiveTrigger({ children, ...props }: ComponentPropsWithRef<'button'>) {
  const size = useControlSize();
  return (
    <Button {...props} size={size} variant="ghost" sx={wrappingControlText(size)}>
      <Pill tone="warning">{children}{size === 'lg' ? null : ' unresolved'}</Pill>
    </Button>
  );
}

/** Match the phone trigger through both the lazy import and the first journal read. */
export function LiveTriggerSlot() {
  const size = useControlSize();
  if (size !== 'lg') return null;
  return (
    <span aria-hidden="true" style={{ visibility: 'hidden', flexShrink: 0 }}>
      <LiveTrigger disabled>…</LiveTrigger>
    </span>
  );
}
