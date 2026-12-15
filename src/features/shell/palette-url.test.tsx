import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { booleanCodec } from '../../app/search';
import { renderApp } from '../../test/render-app';
import { readOnlyNode } from '../../test/server';

describe('palette URL', () => {
  it.each([
    ['<button>Open</button>', { ctrlKey: true }],
    ['<input readonly value="Read only">', { ctrlKey: true }],
    ['<textarea readonly>Read only</textarea>', { metaKey: true }],
    ['<select readonly><option>Read only</option></select>', { ctrlKey: true }],
    ['<input aria-readonly="true" value="Read only">', { metaKey: true }],
    ['<input type="checkbox">', { ctrlKey: true }],
    ['<input type="radio">', { metaKey: true }],
    ['<input type="button" value="Open">', { ctrlKey: true }],
    ['<div contenteditable="false" tabindex="0">Read only</div>', { metaKey: true }],
    ['<div role="textbox" aria-readonly="true" tabindex="0">Read only</div>', { ctrlKey: true }],
    ['<dialog>Closed</dialog><button>Open</button>', { metaKey: true }],
  ])('accepts an ordinary target and prevents its shortcut: %s', async (markup, modifiers) => {
    const view = renderApp('/nodes/lnd-lab/payments?sort=amount#records');
    await screen.findByRole('heading', { name: 'Payments' });
    const context = document.createElement('div');
    context.innerHTML = markup;
    view.container.append(context);
    const target = context.lastElementChild!;
    if (target instanceof HTMLElement) target.focus();
    const event = new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true, ...modifiers });
    fireEvent(target, event);
    await screen.findByRole('combobox', { name: 'Go to' });
    expect(event.defaultPrevented).toBe(true);
    expect(view.router.state.location.search).toMatchObject({ sort: 'amount', palette: 1 });
    expect(view.router.state.location.hash).toBe('records');
    expect(view.history.length).toBe(2);
  });

  it.each(['body', 'dialog'] as const)('respects another modal even when the event originates on %s', async (origin) => {
    const view = renderApp('/nodes/lnd-lab/invoices/new');
    const dialog = await screen.findByRole('dialog', { name: 'Create invoice' });
    const close = within(dialog).getByRole('button', { name: 'Close' });
    close.focus();
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    fireEvent(origin === 'body' ? document.body : close, event);
    await view.router.load();
    expect(event.defaultPrevented).toBe(false);
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
    expect(dialog).toHaveAttribute('open');
    expect(close).toHaveFocus();
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
  });

  it.each([false, true])('restores focus only if unclaimed before the frame (moved: %s)', async (moved) => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const opener = screen.getByRole('link', { name: 'Skip to content' });
    const next = document.createElement('button');
    view.container.append(next);
    opener.focus();
    await view.user.keyboard('{Control>}k{/Control}');
    await screen.findByRole('combobox', { name: 'Go to' });

    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => frames.push(callback));
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    opener.blur();
    if (moved) next.focus();
    expect(document.activeElement).toBe(moved ? next : document.body);
    frames.forEach(callback => callback(performance.now()));
    expect(moved ? next : opener).toHaveFocus();
  });

  it('leaves an already-open palette and its original focus-return target alone', async () => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const opener = screen.getByRole('link', { name: 'Skip to content' });
    opener.focus();
    const first = new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true });
    fireEvent(opener, first);
    const input = await screen.findByRole('combobox', { name: 'Go to' });
    expect(first.defaultPrevented).toBe(true);
    await view.user.type(input, 'invoices');
    const repeat = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    fireEvent(document.body, repeat);
    await view.router.load();
    expect(repeat.defaultPrevented).toBe(false);
    expect(input).toHaveValue('invoices');
    expect(view.history.length).toBe(2);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(view.router.state.location.search.palette).toBeUndefined());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it.each([
    '<input>',
    '<textarea></textarea>',
    '<select><option data-target>Choice</option></select>',
    '<div contenteditable="true"><span data-target>Editing</span></div>',
    '<div contenteditable=""><span data-target>Editing</span></div>',
    '<div contenteditable="plaintext-only"><span data-target>Editing</span></div>',
    '<div role="textbox"><span data-target>Editing</span></div>',
    '<div role="searchbox" aria-readonly="false"><span data-target>Editing</span></div>',
  ])('leaves editable ancestry in control: %s', async (markup) => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const context = document.createElement('div');
    context.innerHTML = markup;
    view.container.append(context);
    const target = context.querySelector('[data-target]') ?? context.firstElementChild!;
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    fireEvent(target, event);
    await view.router.load();
    expect(event.defaultPrevented).toBe(false);
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
  });

  it('checks composed editable ancestry across an open shadow root', async () => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const host = document.createElement('div');
    view.container.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div role="textbox"><span>Editing</span></div>';
    const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, composed: true, cancelable: true });
    fireEvent(shadow.querySelector('span')!, event);
    await view.router.load();
    expect(event.defaultPrevented).toBe(false);
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
  });

  it.each([
    { isComposing: true },
    { repeat: true },
    { altKey: true },
    { shiftKey: true },
    { metaKey: true },
    { ctrlKey: false },
    { key: 'j' },
  ])('leaves an ineligible shortcut unprevented: %j', async (init) => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true, ...init });
    fireEvent(document.body, event);
    await view.router.load();
    expect(event.defaultPrevented).toBe(false);
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
  });

  it('leaves an already-handled shortcut to its local owner', async () => {
    const view = renderApp('/nodes/lnd-lab/payments');
    await screen.findByRole('heading', { name: 'Payments' });
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    event.preventDefault();
    fireEvent(document.body, event);
    await view.router.load();
    expect(view.router.state.location.search.palette).toBeUndefined();
    expect(view.history.length).toBe(1);
  });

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
