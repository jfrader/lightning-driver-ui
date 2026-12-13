import { styled } from '@jfrader/ui';

export type StateTone = 'unknown' | 'success' | 'info' | 'warning' | 'danger';

export interface StateLabel {
  label: string;
  tone: StateTone;
}

const Label = styled.span(({ theme }) => ({
  fontSize: theme.textSize.sm,
  fontWeight: theme.fontWeight.medium,
}));

/** A resource state as a word with a marker; colour is never the only signal. */
export function StateWord({ state }: { state: StateLabel }) {
  return (
    <Label data-app-status={state.tone}>
      <span data-status-marker="" aria-hidden="true">{state.tone === 'danger' && '×'}</span>
      {state.label}
    </Label>
  );
}

export function Stale() {
  return <StateWord state={{ tone: 'warning', label: 'Stale' }} />;
}
