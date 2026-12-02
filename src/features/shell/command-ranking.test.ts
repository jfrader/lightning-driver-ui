import { describe, expect, it } from 'vitest';
import { rankCommands } from './command-ranking';

describe('command ranking', () => {
  it('ranks an exact label ahead of a word prefix, regardless of registry order', () => {
    const commands = [{ value: 'prefix', label: 'Payments' }, { value: 'exact', label: 'Pay' }];
    expect(rankCommands(commands, 'pay').map((item) => item.value)).toEqual(['exact', 'prefix']);
  });

  it.each([
    ['receive invoice', 'Create invoice', 'receive request', true],
    ['invoice pay', 'Pay invoice', undefined, true],
    ['  PAY\t INVOICE  ', 'Pay   invoice', undefined, true],
    ['piv', 'Pay invoice', undefined, true],
    ['invocie', 'Create invoice', undefined, true],
    ['invoce', 'Create invoice', undefined, true],
    ['invoicce', 'Create invoice', undefined, true],
    ['invoixe', 'Create invoice', undefined, true],
    ['invxxce', 'Create invoice', undefined, false],
    ['pya', 'Pay invoice', undefined, false],
    ['xyz', 'Pay invoice', undefined, false],
    ['pay xyz', 'Pay invoice', undefined, false],
  ])('matches %j against %j and keywords %j: %j', (query, label, keywords, matches) => {
    expect(rankCommands([{ value: 'command', label, keywords }], query)).toHaveLength(matches ? 1 : 0);
  });

  it.each([
    ['pay', ['Repayment', 'Payments'], ['Payments', 'Repayment']],
    ['piv', ['Pay very large invoice', 'Pay invoice'], ['Pay invoice', 'Pay very large invoice']],
    ['pay', ['Replay', 'Pay invoice'], ['Pay invoice', 'Replay']],
    ['invoice', ['Invoixe', 'Invoice list'], ['Invoice list', 'Invoixe']],
  ])('orders %j matches by quality and compactness', (query, labels, expected) => {
    expect(rankCommands(labels.map((label) => ({ value: label, label })), query).map((item) => item.label)).toEqual(expected);
  });

  it('prefers labels over keyword-only matches and requires every token', () => {
    const commands = [
      { value: 'keyword', label: 'Create request', keywords: 'invoice' },
      { value: 'label', label: 'Invoice list' },
    ];
    expect(rankCommands(commands, 'invoice').map((item) => item.value)).toEqual(['label', 'keyword']);
    expect(rankCommands(commands, 'invoice request').map((item) => item.value)).toEqual(['keyword']);
  });

  it('uses recency only for textual ties and preserves stable registry and empty-query order', () => {
    const commands = [
      { value: 'first', label: 'Pay invoice', group: 'Forms' },
      { value: 'second', label: 'Pay invoice', group: 'Forms' },
      { value: 'exact', label: 'Pay', group: 'Destinations' },
    ];
    const recent = new Map([['second', 2], ['first', 1]]);
    expect(rankCommands(commands, 'pay').map((item) => item.value)).toEqual(['exact', 'first', 'second']);
    expect(rankCommands(commands, 'pay', recent).map((item) => item.value)).toEqual(['exact', 'second', 'first']);
    expect(rankCommands(commands, ' \t ', recent)).toEqual(commands);
    expect(commands.map((item) => item.value)).toEqual(['first', 'second', 'exact']);
  });

  it('orders groups by their strongest item without duplicating commands', () => {
    const commands = [
      { value: 'form', label: 'Invoice creation', group: 'Forms' },
      { value: 'weak', label: 'Old invoices', group: 'Destinations' },
      { value: 'exact', label: 'Invoice', group: 'Destinations' },
    ];
    expect(rankCommands(commands, 'invoice').map((item) => item.value)).toEqual(['exact', 'weak', 'form']);
  });
});
