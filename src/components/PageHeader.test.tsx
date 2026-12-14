import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppearanceProvider } from '../features/appearance/AppearanceProvider';
import { NODE_DESTINATIONS } from '../features/shell/nav-model';
import { PageHeader, PageHeaderActions } from './PageHeader';
import { PageHeaderActionsContext } from './page-header-context';

function PaymentsHeader() {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return (
    <AppearanceProvider>
      <PageHeader title={NODE_DESTINATIONS.payments.label} actionsRef={setTarget} />
      <PageHeaderActionsContext value={target}>
        <PageHeaderActions><button>Pay invoice</button></PageHeaderActions>
      </PageHeaderActionsContext>
    </AppearanceProvider>
  );
}

it('renders the destination title once before the page actions', () => {
  render(<PaymentsHeader />);
  const title = screen.getByRole('heading');
  expect(title).toHaveAccessibleName('Payments');
  const action = screen.getByRole('button', { name: 'Pay invoice' });
  expect(action).toBeVisible();
  expect(title.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
