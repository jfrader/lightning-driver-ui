export interface SearchableCommand {
  value: string;
  label: string;
  keywords?: string;
  group?: string;
}

const normalize = (text: string) => text.toLowerCase().trim().replace(/\s+/gu, ' ');

const MatchQuality = { wordPrefix: 0, contiguous: 1, subsequence: 2, singleEdit: 3 } as const;
type TokenMatch = { quality: typeof MatchQuality[keyof typeof MatchQuality]; gaps: number };
type MatchScore = [
  nonExactLabel: number,
  keywordMatches: number,
  weakestQuality: number,
  corrections: number,
  totalQuality: number,
  subsequenceGaps: number,
];
type RankedScore = [...MatchScore, negativeRecency: number, registryOrder: number];
const MIN_TYPO_LENGTH = 4;

function singleEdit(token: string, word: string): boolean {
  if (Math.abs(token.length - word.length) > 1) return false;
  let index = 0;
  while (index < token.length && token[index] === word[index]) index++;
  if (token.length !== word.length) {
    return token.length > word.length
      ? token.slice(index + 1) === word.slice(index)
      : token.slice(index) === word.slice(index + 1);
  }
  return token.slice(index + 1) === word.slice(index + 1)
    || (token[index] === word[index + 1] && token[index + 1] === word[index]
      && token.slice(index + 2) === word.slice(index + 2));
}

function matchToken(token: string, text: string): TokenMatch | null {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.some((word) => word.startsWith(token))) return { quality: MatchQuality.wordPrefix, gaps: 0 };
  if (text.includes(token)) return { quality: MatchQuality.contiguous, gaps: 0 };
  let gaps = Infinity;
  for (let start = text.indexOf(token[0]); start !== -1; start = text.indexOf(token[0], start + 1)) {
    let end = start;
    for (let index = 1; index < token.length && end !== -1; index++) {
      end = text.indexOf(token[index], end + 1);
    }
    if (end !== -1) gaps = Math.min(gaps, end - start + 1 - token.length);
  }
  if (Number.isFinite(gaps)) return { quality: MatchQuality.subsequence, gaps };
  if (token.length >= MIN_TYPO_LENGTH && words.some((word) => singleEdit(token, word))) {
    return { quality: MatchQuality.singleEdit, gaps: 0 };
  }
  return null;
}

function scoreCommand(command: SearchableCommand, query: string): MatchScore | null {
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
    Number(label !== query && label.split('…', 1)[0].trim() !== query),
    found.reduce((sum, match) => sum + match.keyword, 0),
    Math.max(...found.map((match) => match.quality)),
    found.reduce((sum, match) => sum + Number(match.quality === MatchQuality.singleEdit), 0),
    found.reduce((sum, match) => sum + match.quality, 0),
    found.reduce((sum, match) => sum + match.gaps, 0),
  ];
}

export function matchesCommand(command: SearchableCommand, query: string): boolean {
  const text = normalize(query);
  return !text || scoreCommand(command, text) !== null;
}

export function createCommandFilter(commands: readonly SearchableCommand[]) {
  const owners = new Map<string, SearchableCommand[]>();
  // The shared palette calls its boolean filter with either registered label text or keywords.
  // Index both, normalizing case/whitespace and retaining every owner of duplicate strings.
  for (const command of commands) {
    for (const text of [command.label, command.keywords]) {
      if (text === undefined) continue;
      const key = normalize(text);
      const entries = owners.get(key) ?? [];
      entries.push(command);
      owners.set(key, entries);
    }
  }
  return (text: string, query: string): boolean =>
    owners.get(normalize(text))?.some((command) => matchesCommand(command, query)) ?? false;
}

export function rankCommands<T extends SearchableCommand>(
  commands: readonly T[], query: string, recency: ReadonlyMap<string, number> = new Map(),
): T[] {
  const text = normalize(query);
  if (!text) return [...commands];
  const ranked = commands.flatMap((command, index) => {
    const score = scoreCommand(command, text);
    return score ? [{ command, score: [...score, -(recency.get(command.value) ?? 0), index] satisfies RankedScore }] : [];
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
