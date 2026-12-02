import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppearanceProvider } from '../features/appearance/AppearanceProvider';
import { NODE_DESTINATIONS } from '../features/shell/nav-model';
import { PageHeader, PageHeaderActions } from './PageHeader';
import { PageHeaderActionsContext } from './page-header-context';

it('renders the destination title once while page code supplies only actions', () => {
  const target = document.createElement('div');
  document.body.append(target);
  try {
    render(
      <AppearanceProvider>
        <PageHeader title={NODE_DESTINATIONS.payments.label} />
        <PageHeaderActionsContext value={target}>
          <PageHeaderActions><button>Pay invoice</button></PageHeaderActions>
        </PageHeaderActionsContext>
      </AppearanceProvider>,
    );
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Payments' })).toBeVisible();
    expect(within(target).getByRole('button', { name: 'Pay invoice' })).toBeVisible();
  } finally {
    target.remove();
  }
});
