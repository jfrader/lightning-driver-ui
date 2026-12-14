import { useLayoutEffect, useRef, type ReactNode, type MouseEvent } from 'react';
import { Flex } from '@jfrader/ui';
import { TABLE_QUERY } from '../config';
import { WorkLayout } from './WorkLayout';

interface InspectorLayoutProps {
  header?: ReactNode;
  list: ReactNode;
  /** The selected record's inspector, or `null` when nothing is selected. */
  inspector: ReactNode | null;
  inspectorLabel: string;
  selected?: string;
}

/** A resource list with its inspector beside it on wide screens, below it otherwise. */
export function InspectorLayout({ header, list, inspector, inspectorLabel, selected }: InspectorLayoutProps) {
  const main = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);
  const invoker = useRef<HTMLElement | null>(null);
  const pending = useRef(false);
  const wasOpen = useRef(inspector !== null);
  const scroll = useRef({ x: 0, y: 0 });
  const current = useRef<HTMLElement | null>(null);
  const captureOpen = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-row-primary]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    if (link.href === window.location.href) {
      aside.current?.focus();
      return;
    }
    invoker.current = link;
    scroll.current = { x: window.scrollX, y: window.scrollY };
    pending.current = true;
  };
  useLayoutEffect(() => {
    const open = inspector !== null;
    if (selected) {
      current.current = main.current?.querySelector<HTMLElement>('[data-row-primary][aria-current]') ?? main.current;
    }
    if (open && pending.current) {
      const element = aside.current;
      element?.focus({ preventScroll: true });
      // Stacked layouts put the inspector below the list, so it has to be brought into view;
      // beside the list its top is already on screen and the page must not move.
      const list = element?.previousElementSibling;
      if (element && list && element.getBoundingClientRect().top >= list.getBoundingClientRect().bottom - 1) {
        element.scrollIntoView({ block: selected && !window.matchMedia(TABLE_QUERY).matches ? 'end' : 'start' });
      } else if (selected && element && element.getBoundingClientRect().top < 0) {
        element.scrollIntoView({ block: 'start' });
      }
      pending.current = false;
    } else if (!open && wasOpen.current) {
      if (invoker.current?.isConnected && (!current.current || current.current === invoker.current)) {
        invoker.current.focus({ preventScroll: true });
        window.scrollTo(scroll.current.x, scroll.current.y);
      } else if (current.current) {
        (current.current.isConnected ? current.current : main.current)?.focus();
      }
      current.current = null;
      invoker.current = null;
      pending.current = false;
    }
    wasOpen.current = open;
  });
  return (
    <WorkLayout
      main={
        <Flex ref={main} tabIndex={-1} direction="column" gap="md" onClickCapture={captureOpen}>
          {header}
          {list}
        </Flex>
      }
      aside={inspector}
      asideLabel={inspectorLabel}
      asideRef={aside}
      asideTabIndex={-1}
    />
  );
}
