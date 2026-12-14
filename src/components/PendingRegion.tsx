import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { keyframes } from '@emotion/react';
import { styled } from '@jfrader/ui';
import { vars as theme } from '@jfrader/tokens/vars';
import { PAGE_BODY_FADE_MS, REDUCED_MOTION_MEDIA, REDUCED_MOTION_QUERY } from '../config';
import { useMediaQuery } from '../lib/use-media-query';
import { VisuallyHidden } from './VisuallyHidden';

const blink = keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: .2 } });
const enter = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
const Frame = styled.div({ position: 'relative', minInlineSize: 0 });
const Body = styled.div({
  '&[inert]': { opacity: 0, transition: `opacity ${PAGE_BODY_FADE_MS}ms ${theme.motion.easeStandard}` },
  '&[data-phase="pending"]': { visibility: 'hidden' },
  '&[data-phase="entering"]': { animation: `${enter} ${PAGE_BODY_FADE_MS}ms ${theme.motion.easeStandard}` },
  [REDUCED_MOTION_MEDIA]: { transition: 'none !important', animation: 'none !important' },
});
const Cursor = styled.span({
  position: 'absolute', top: 14, left: 10, width: 8, height: 16, borderRadius: 2,
  backgroundColor: theme.color.text, pointerEvents: 'none', zIndex: 1,
  animation: `${blink} 1s cubic-bezier(.25,.46,.45,.94) infinite`,
  [REDUCED_MOTION_MEDIA]: { animation: 'none', opacity: 1 },
  '@media (forced-colors: active)': { backgroundColor: 'CanvasText' },
});

type PendingRegionProps = { pending: boolean; label: string; children?: ReactNode } & (
  | { mode?: 'page'; outgoing?: boolean }
  | { mode: 'local'; identity: string; refreshing?: boolean }
);

/** Local identities include node/resource/selection; refreshing is silent, undimmed background work. */
export function PendingRegion(props: PendingRegionProps) {
  return props.mode === 'local'
    ? <LocalRegion key={props.identity} {...props} />
    : <PageRegion {...props} />;
}

const RetainedBody = styled.div({
  '&[data-retained="true"]': {
    pointerEvents: 'none',
    '& :disabled': { opacity: 1 },
    '@media (forced-colors: none)': {
      '--ui-color-surface': theme.color.bg,
      '--ui-color-surface-raised': theme.color.bg,
      '--ui-color-border': theme.color.borderSubtle,
      '--ui-color-border-control': theme.color.borderSubtle,
      '& :is(svg, span[aria-hidden="true"]:empty)': { color: theme.color.borderStrong },
      '& :is(th, td, hr)': { borderColor: theme.color.bgSoft },
    },
    '@media (forced-colors: active)': {
      '& span[aria-hidden="true"]:empty': { outline: 'thin dashed CanvasText', outlineOffset: theme.space[1] },
    },
  },
});
const LocalStatus = styled.p({
  margin: 0,
  minBlockSize: '1lh',
  color: theme.color.textMuted,
  fontSize: theme.textSize.sm,
});
const PageBusyContext = createContext(false);
const EMPTY_LOCAL_REGION_IDENTITY = 'empty-local-region';

function LocalRegion({ pending, label, children, refreshing = false }: Extract<PendingRegionProps, { mode: 'local' }>) {
  const pageBusy = useContext(PageBusyContext);
  const snapshot = useRef<ReactNode>(undefined);
  const hasSnapshot = useRef(false);
  useLayoutEffect(() => {
    if (!pending) {
      snapshot.current = children;
      hasSnapshot.current = true;
    }
  }, [pending, children]);
  const retained = pending && hasSnapshot.current;
  return (
    <Frame data-testid="local-region">
      <LocalStatus role="status" aria-live="polite" aria-atomic="true">{pending && !pageBusy ? label : ''}</LocalStatus>
      <div aria-busy={pending || refreshing}>
        <RetainedBody inert={pending} data-retained={retained}>
          {pending ? snapshot.current : children}
        </RetainedBody>
      </div>
    </Frame>
  );
}

/** Literal fallback for a local region without a snapshot. */
export function LocalPending({ label }: { label: string }) {
  return <PendingRegion mode="local" identity={EMPTY_LOCAL_REGION_IDENTITY} pending label={label} />;
}

/** One page episode; callers aggregate code and blocking data before passing pending. */
function PageRegion({ pending, outgoing, label, children }: Extract<PendingRegionProps, { mode?: 'page' }>) {
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const [entering, setEntering] = useState(pending);
  const body = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  useLayoutEffect(() => {
    if (pending) setEntering(true);
    if (!pending && reduced) setEntering(false);
    if (pending || !body.current) return;
    const measure = () => { height.current = body.current?.getBoundingClientRect().height ?? 0; };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(body.current);
    return () => observer.disconnect();
  }, [pending, reduced]);
  const active = pending || (entering && !reduced);
  return (
    <>
      <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">{active ? label : ''}</VisuallyHidden>
      <Frame data-testid="page-body" aria-busy={active} style={active ? { minHeight: height.current } : undefined}>
        <Body ref={body} inert={pending} data-phase={outgoing ? 'outgoing' : pending ? 'pending' : active ? 'entering' : 'ready'}
          onAnimationEnd={(event) => { if (event.target === event.currentTarget && !pending) setEntering(false); }}>
          <PageBusyContext value={active}>{children}</PageBusyContext>
        </Body>
        {active && <Cursor data-testid="page-cursor" aria-hidden="true" />}
      </Frame>
    </>
  );
}
