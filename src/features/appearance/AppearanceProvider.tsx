import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Global } from '@emotion/react';
import { ThemeRoot } from '@jfrader/ui';
import { vars as theme } from '@jfrader/tokens/vars';
import { LIGHT_SCHEME_QUERY } from '../../config';
import { useMediaQuery } from '../../lib/use-media-query';
import { AppearanceContext } from './appearance-context';
import { motionStyles, withCrossfade } from './motion';
import { THEME_TOKENS } from './palette';
import { readThemePreference, resolveTheme, writeThemePreference, type ThemePreference } from './theme-preference';

const canvasStyle = {
  minBlockSize: '100dvh',
  backgroundColor: theme.color.bg,
  color: theme.color.text,
  fontFamily: theme.font.sans,
};

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState(readThemePreference);
  const systemPrefersLight = useMediaQuery(LIGHT_SCHEME_QUERY);
  const resolved = resolveTheme(preference, systemPrefersLight);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  const setPreference = useCallback((next: ThemePreference) => {
    writeThemePreference(next);
    withCrossfade(() => flushSync(() => setPreferenceState(next)));
  }, []);
  const value = useMemo(() => ({ preference, setPreference, theme: resolved }), [preference, setPreference, resolved]);

  return (
    <AppearanceContext value={value}>
      <Global styles={motionStyles} />
      <ThemeRoot theme={resolved} tokens={THEME_TOKENS[resolved]} sx={canvasStyle}>
        {children}
      </ThemeRoot>
    </AppearanceContext>
  );
}
