import { Suspense, type ReactNode } from 'react';
import { CatchBoundary } from '@tanstack/react-router';
import { ErrorNotice } from '../../components/ErrorNotice';
import { LocalPending } from '../../components/PendingRegion';

function failure({ error, reset }: { error: unknown; reset: () => void }) {
  return <ErrorNotice error={error} onRetry={reset} />;
}

export function Widget({ name, children }: { name: string; children: ReactNode }) {
  return (
    <CatchBoundary getResetKey={() => name} errorComponent={failure}>
      <Suspense fallback={<LocalPending label={`Loading ${name}…`} />}>{children}</Suspense>
    </CatchBoundary>
  );
}
