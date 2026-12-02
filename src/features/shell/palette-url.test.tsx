import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { booleanCodec } from '../../app/search';
import { renderApp } from '../../test/render-app';
import { readOnlyNode } from '../../test/server';

describe('palette URL', () => {
  it('retains disabled reasons and counts while skipping disabled matches on Enter', async () => {
    const view = renderApp(`/nodes/${readOnlyNode.id}/payments?palette=1`);
    const input = await screen.findByRole('combobox', { name: 'Go to' });
    await view.user.type(input, 'invoices');
    const blocked = await screen.findByRole('option', { name: /Pay invoice.*read.only/i });
    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('3 results');
    await view.user.click(blocked);
    expect(view.router.state.location.search.palette).toBe(1);
    await view.user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(view.router.state.location.pathname).toBe(`/nodes/${readOnlyNode.id}/invoices`));
  });

  it('ranks label and keyword tokens together and keeps keyboard navigation and counts aligned', async () => {
    const view = renderApp('/nodes/lnd-lab/payments?palette=1');
    const input = await screen.findByRole('combobox', { name: 'Go to' });
    await view.user.type(input, 'invoice lightning');
    await waitFor(() => expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Pay invoice…']));
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('1 result');
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)).toHaveTextContent('Pay invoice…');
    await view.user.keyboard('{Enter}');
    await waitFor(() => expect(view.router.state.location.pathname).toBe('/nodes/lnd-lab/payments/new'));
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
  });

  it('orders groups by their strongest match and announces reordered and empty results', async () => {
    const view = renderApp('/nodes/lnd-lab/payments?palette=1');
    const input = await screen.findByRole('combobox', { name: 'Go to' });
    await view.user.type(input, 'invoices');
    await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent(/^Invoices$/));
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Invoices', 'Pay invoice…', 'Create invoice…']);
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('3 results');
    await view.user.keyboard('{ArrowDown}');
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)).toHaveTextContent('Pay invoice…');
    await view.user.clear(input);
    await view.user.type(input, 'zzzzzzzz');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('0 results');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it.each([1, '1', undefined, null, true, false, 0, 'true', '0', ['1']])('round trips the boolean codec for %j', (value) => {
    const enabled = value === 1 || value === '1';
    expect(booleanCodec.parse(value)).toBe(enabled);
    expect(booleanCodec.serialize(booleanCodec.parse(value))).toBe(enabled ? 1 : undefined);
  });

  it('pushes on shortcut, pops on Escape and reopens with Forward without changing filters', async () => {
    const view = renderApp('/nodes/lnd-lab/payments?sort=amount');
    await screen.findByRole('heading', { name: 'Payments' });
    await view.user.keyboard('{Control>}k{/Control}');
    await screen.findByRole('combobox', { name: 'Go to' });
    expect(view.router.state.location.search).toMatchObject({ sort: 'amount', palette: 1 });
    expect(view.history.length).toBe(2);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(view.router.state.location.search.palette).toBeUndefined());
    view.history.forward();
    expect(await screen.findByRole('combobox', { name: 'Go to' })).toBeInTheDocument();
    expect(view.history.length).toBe(2);
  });

  it('cold-loads on the current location and dismisses without navigating away', async () => {
    const view = renderApp('/more?palette=1');
    await screen.findByRole('combobox', { name: 'Go to' });
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(view.router.state.location.search.palette).toBeUndefined());
    expect(view.router.state.location.pathname).toBe('/more');
    expect(view.history.length).toBe(1);
  });

  it('remembers an enabled selection only for tied searches in this session, not empty queries', async () => {
    const view = renderApp('/nodes/lnd-lab/payments?palette=1');
    let input = await screen.findByRole('combobox', { name: 'Go to' });
    await view.user.type(input, 'invoice');
    await view.user.click(screen.getByRole('option', { name: 'Create invoice…' }));
    await waitFor(() => expect(view.router.state.location.pathname).toBe('/nodes/lnd-lab/invoices/new'));
    const form = await screen.findByRole('dialog', { name: 'Create invoice' });
    await view.user.click(within(form).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await view.user.keyboard('{Control>}k{/Control}');
    input = await screen.findByRole('combobox', { name: 'Go to' });
    await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent('Pay invoice…'));
    await view.user.type(input, 'invoice');
    await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent('Create invoice…'));
    view.unmount();
    const fresh = renderApp('/nodes/lnd-lab/payments?palette=1');
    await fresh.user.type(await screen.findByRole('combobox', { name: 'Go to' }), 'invoice');
    await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent('Pay invoice…'));
  });
});
