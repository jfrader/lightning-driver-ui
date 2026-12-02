export interface SearchableCommand {
  value: string;
  label: string;
  keywords?: string;
  group?: string;
}

const normalize = (text: string) => text.toLowerCase().trim().replace(/\s+/gu, ' ');

type TokenMatch = { quality: number; gaps: number };
const MIN_TYPO_LENGTH = 4;

function singleEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let index = 0;
  while (index < a.length && a[index] === b[index]) index++;
  if (a.length !== b.length) {
    return a.length > b.length
      ? a.slice(index + 1) === b.slice(index)
      : a.slice(index) === b.slice(index + 1);
  }
  return a.slice(index + 1) === b.slice(index + 1)
    || (a[index] === b[index + 1] && a[index + 1] === b[index]
      && a.slice(index + 2) === b.slice(index + 2));
}

function matchToken(token: string, text: string): TokenMatch | null {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.some((word) => word.startsWith(token))) return { quality: 0, gaps: 0 };
  if (text.includes(token)) return { quality: 1, gaps: 0 };
  let gaps = Infinity;
  for (let start = text.indexOf(token[0]); start !== -1; start = text.indexOf(token[0], start + 1)) {
    let end = start;
    for (let index = 1; index < token.length && end !== -1; index++) {
      end = text.indexOf(token[index], end + 1);
    }
    if (end !== -1) gaps = Math.min(gaps, end - start + 1 - token.length);
  }
  if (Number.isFinite(gaps)) return { quality: 2, gaps };
  if (token.length >= MIN_TYPO_LENGTH && words.some((word) => singleEdit(token, word))) {
    return { quality: 3, gaps: 0 };
  }
  return null;
}

function scoreCommand(command: SearchableCommand, query: string): number[] | null {
  const label = normalize(command.label);
  const keywords = normalize(command.keywords ?? '');
  const matches = query.split(' ').map((token) => {
    const labelMatch = matchToken(token, label);
    if (labelMatch) return { ...labelMatch, keyword: 0 };
    const keywordMatch = matchToken(token, keywords);
    return keywordMatch ? { ...keywordMatch, keyword: 1 } : null;
  });
  if (matches.some((match) => match === null)) return null;
  const found = matches.filter((match) => match !== null);
  return [
    Number(label !== query),
    found.reduce((sum, match) => sum + match.keyword, 0),
    Math.max(...found.map((match) => match.quality)),
    found.reduce((sum, match) => sum + Number(match.quality === 3), 0),
    found.reduce((sum, match) => sum + match.quality, 0),
    found.reduce((sum, match) => sum + match.gaps, 0),
  ];
}

export function matchesCommand(command: SearchableCommand, query: string): boolean {
  const text = normalize(query);
  return !text || scoreCommand(command, text) !== null;
}

export function rankCommands<T extends SearchableCommand>(
  commands: readonly T[], query: string, recency: ReadonlyMap<string, number> = new Map(),
): T[] {
  const text = normalize(query);
  if (!text) return [...commands];
  const ranked = commands.flatMap((command, index) => {
    const score = scoreCommand(command, text);
    return score ? [{ command, score: [...score, -(recency.get(command.value) ?? 0), index] }] : [];
  }).sort((a, b) => {
    for (let index = 0; index < a.score.length; index++) {
      const difference = a.score[index] - b.score[index];
      if (difference) return difference;
    }
    return 0;
  });
  const groups = new Map<string | undefined, T[]>();
  for (const { command } of ranked) {
    const group = groups.get(command.group) ?? [];
    group.push(command);
    groups.set(command.group, group);
  }
  return [...groups.values()].flat();
}
