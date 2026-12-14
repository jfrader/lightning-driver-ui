import { themeTokenStyle } from '@jfrader/ui';
import { vars as theme } from '@jfrader/tokens/vars';
import { REDUCED_MOTION_MEDIA, REDUCED_MOTION_QUERY } from '../../config';
import { duration, easing } from './motion-tokens';

function motionTokens({ fast, base, slow }: typeof duration) {
  const tokens = themeTokenStyle({
    motion: {
      duration: { fast: `${fast}ms`, base: `${base}ms`, slow: `${slow}ms`, presence: `${slow}ms` },
      easeStandard: easing,
      easePresence: easing,
    },
  });
  return { ...tokens };
}

// Snapshots inherit from the document, while controls and portals can start a new theme scope.
const scopes = 'html:root, html [data-theme]';
export const motionStyles = {
  [scopes]: motionTokens(duration),
  '::view-transition-old(root), ::view-transition-new(root)': {
    animationDuration: theme.motion.duration.base,
    animationTimingFunction: theme.motion.easeStandard,
  },
  [REDUCED_MOTION_MEDIA]: {
    [scopes]: motionTokens({ fast: 0, base: 0, slow: 0 }),
    '::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*)': { animation: 'none' },
  },
};

export function withCrossfade(apply: () => void): void {
  if (!('startViewTransition' in document) || window.matchMedia(REDUCED_MOTION_QUERY).matches) {
    apply();
    return;
  }
  document.startViewTransition(apply);
}
