import { useEffect } from 'react';
import { SHELL_QUERY } from '../../config';
import { useMediaQuery } from '../../lib/use-media-query';

/** `true` for the desktop workbench (sidebar + status strip), `false` for the phone shell. */
export function useDesktopShell(): boolean {
  return useMediaQuery(SHELL_QUERY);
}

/** Desktop controls stay compact; touch layouts get 44px+ targets. */
export function useControlSize(): 'sm' | 'lg' {
  return useDesktopShell() ? 'sm' : 'lg';
}

/** Reapply the scroll margin on focus, viewport changes and layout growth, not user scrolling. */
export function usePhoneFocusClearance() {
  const desktop = useDesktopShell();
  useEffect(() => {
    if (desktop) return;
    const viewport = window.visualViewport;
    const root = document.documentElement.style;
    const tabs = document.querySelector('[data-phone-tabs]');
    const reveal = () => {
      const target = document.activeElement;
      if (target?.matches('main :focus-visible, [data-ui="bottom-sheet-body"] :focus-visible')) {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    const resize = () => {
      if (tabs) root.setProperty('--phone-tabs', `${tabs.getBoundingClientRect().height}px`);
      if (viewport) root.setProperty('--keyboard-inset', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      reveal();
    };
    const bar = new ResizeObserver(resize);
    if (tabs) bar.observe(tabs);
    let observer: ResizeObserver | undefined;
    const stop = () => observer?.disconnect();
    const watch = () => {
      stop();
      const target = document.activeElement;
      if (!target?.matches(':focus-visible')) return;
      reveal();
      const body = target.closest('[data-ui="bottom-sheet-body"]');
      observer = new ResizeObserver(reveal);
      observer.observe(body ?? document.body);
      if (body) for (const child of body.children) observer.observe(child);
    };
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    document.addEventListener('focusin', watch);
    document.addEventListener('focusout', stop);
    return () => {
      stop();
      bar.disconnect();
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      root.removeProperty('--phone-tabs');
      root.removeProperty('--keyboard-inset');
      document.removeEventListener('focusin', watch);
      document.removeEventListener('focusout', stop);
    };
  }, [desktop]);
}
