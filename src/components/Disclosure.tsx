import { useState, type ReactNode } from 'react';
import { Accordion } from '@jfrader/ui';
import { TOUCH_TARGET } from '../config';

const TRIGGER = { trigger: { sx: { minBlockSize: TOUCH_TARGET } } };

interface DisclosureProps {
  value: string;
  label: string;
  children: ReactNode;
  unmountClosed?: boolean;
}

/** One collapsed section (technical details, node context) whose trigger is a full touch target. */
export function Disclosure({ value, label, children, unmountClosed }: DisclosureProps) {
  const [open, setOpen] = useState(false);
  const panel = unmountClosed && !open ? null : children;
  return <Accordion collapsible items={[{ value, label, panel }]} slotProps={TRIGGER}
    onValueChange={next => setOpen(next === value)} />;
}
