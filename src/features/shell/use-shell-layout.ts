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

/** Reapply PhoneMain's scroll margin when layout pushes keyboard focus down, not on user scroll. */
export function usePhoneFocusClearance() {
  const desktop = useDesktopShell();
  useEffect(() => {
    if (desktop) return;
    let observer: ResizeObserver | undefined;
    const stop = () => observer?.disconnect();
    const watch = () => {
      stop();
      const target = document.activeElement;
      if (!target?.matches('main :focus-visible')) return;
      const documentBottom = () => target.getBoundingClientRect().bottom + window.scrollY;
      let bottom = documentBottom();
      observer = new ResizeObserver(() => {
        const next = documentBottom();
        if (next > bottom) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        bottom = next;
      });
      observer.observe(document.body);
    };
    document.addEventListener('focusin', watch);
    document.addEventListener('focusout', stop);
    return () => {
      stop();
      document.removeEventListener('focusin', watch);
      document.removeEventListener('focusout', stop);
    };
  }, [desktop]);
}
