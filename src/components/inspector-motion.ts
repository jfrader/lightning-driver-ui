import { keyframes } from '@emotion/react';
import { vars as theme } from '@jfrader/tokens/vars';
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { REDUCED_MOTION_MEDIA, REDUCED_MOTION_QUERY } from '../config';
import { useMediaQuery } from '../lib/use-media-query';

const enter = keyframes({ from: { opacity: 0, translate: `var(--inspector-offset, ${theme.space[4]} 0)` } });
const exit = keyframes({ to: { opacity: 0 } });

const inspectorMotion = {
  animation: `${enter} ${theme.motion.duration.presence} ${theme.motion.easePresence}`,
  '&[data-inspector="sheet"]': { '--inspector-offset': `0 ${theme.space[4]}` },
  '&[inert]': {
    animation: `${exit} ${theme.motion.duration.base} ${theme.motion.easeStandard} forwards`,
    pointerEvents: 'none',
  },
  [REDUCED_MOTION_MEDIA]: { '&&': { animation: 'none' } },
} as const;

export function useInspectorMotion(inspector: ReactNode, sheet: boolean) {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const aside = useRef<HTMLElement>(null);
  const originalStyle = useRef('');
  const snapshot = useRef({ inspector, sheet });
  const [finished, setFinished] = useState(false);
  const exiting = inspector === null && snapshot.current.inspector != null && !reduced && !finished;

  // Freeze the outgoing box before the grid and the phone scroll region release their space.
  const attach = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    if (aside.current === element) element.style.cssText = originalStyle.current;
    aside.current = element;
    return () => {
      originalStyle.current = element.style.cssText;
      const { left, top, width, height } = element.getBoundingClientRect();
      Object.assign(element.style, {
        position: 'fixed', boxSizing: 'border-box', left: `${left}px`, top: `${top}px`,
        width: `${width}px`, height: `${height}px`, opacity: getComputedStyle(element).opacity,
      });
    };
  }, []);
  useLayoutEffect(() => {
    if (!exiting) {
      snapshot.current = { inspector, sheet };
      if (inspector === null) aside.current = null;
      else setFinished(false);
      return;
    }
    let active = true;
    const animations = aside.current?.getAnimations().map(animation => animation.finished) ?? [];
    void Promise.allSettled(animations).then(() => {
      if (active) setFinished(true);
    });
    return () => { active = false; };
  }, [inspector, sheet, exiting]);
  const asideProps = {
    ref: exiting ? undefined : attach,
    tabIndex: -1,
    inert: exiting,
    css: inspectorMotion,
    'data-inspector': (exiting ? snapshot.current.sheet : sheet) ? 'sheet' : 'panel',
    'data-record-sheet': sheet || undefined,
  };
  return { aside, asideProps, content: exiting ? snapshot.current.inspector : inspector };
}
