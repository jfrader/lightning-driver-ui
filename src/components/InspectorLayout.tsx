import { useEffect, useLayoutEffect, useRef, type ReactNode, type MouseEvent } from 'react';
import { Flex } from '@jfrader/ui';
import { TABLE_QUERY } from '../config';
import { useMediaQuery } from '../lib/use-media-query';
import { WorkLayout } from './WorkLayout';
import { useInspectorMotion } from './inspector-motion';

interface InspectorLayoutProps {
  header?: ReactNode;
  list: ReactNode;
  /** The selected record's inspector, or `null` when nothing is selected. */
  inspector: ReactNode | null;
  inspectorLabel: string;
  selected?: string;
  onDismiss?: () => void;
}

/** URL-selected records share the screen with their list, even in the phone sheet. */
export function InspectorLayout({ header, list, inspector, inspectorLabel, selected, onDismiss }: InspectorLayoutProps) {
  const table = useMediaQuery(TABLE_QUERY);
  const sheet = !!selected && !table;
  const main = useRef<HTMLDivElement>(null);
  const { aside, asideProps, content } = useInspectorMotion(inspector, sheet);
  const invoker = useRef<HTMLElement | null>(null);
  const pending = useRef(false);
  const wasOpen = useRef(inspector !== null);
  const scroll = useRef({ x: 0, y: 0 });
  const current = useRef<HTMLElement | null>(null);
  const currentLink = () => main.current?.querySelector<HTMLElement>('[data-row-primary][aria-current]');
  useEffect(() => {
    if (!selected || !onDismiss) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[aria-modal="true"], [aria-expanded="true"][role="combobox"]')) return;
      // Back can update the active link before the inspector commits its new content.
      current.current = currentLink() ?? main.current;
      onDismiss();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [selected, onDismiss]);
  const captureOpen = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-row-primary]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    if (link.href === window.location.href) {
      aside.current?.focus();
      return;
    }
    if (!sheet) {
      invoker.current = link;
      scroll.current = { x: window.scrollX, y: window.scrollY };
    }
    pending.current = true;
  };
  useLayoutEffect(() => {
    const open = inspector !== null;
    if (selected) {
      const card = currentLink();
      if (sheet && card && card !== current.current) {
        card.scrollIntoView({ block: pending.current ? 'center' : 'nearest' });
        if (aside.current) aside.current.scrollTop = 0;
      }
      current.current = card ?? main.current;
    }
    if (open && pending.current) {
      const element = aside.current;
      element?.focus({ preventScroll: true });
      // Stacked layouts put the inspector below the list, so it has to be brought into view;
      // beside the list its top is already on screen and the page must not move.
      const list = !sheet && element?.previousElementSibling;
      if (element && list && element.getBoundingClientRect().top >= list.getBoundingClientRect().bottom - 1) {
        element.scrollIntoView({ block: 'start' });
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
      aside={content}
      asideLabel={inspectorLabel}
      asideProps={asideProps}
    />
  );
}
