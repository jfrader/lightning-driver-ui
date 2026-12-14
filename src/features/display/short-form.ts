const SHORT_HEAD = 8;
const SHORT_TAIL = 6;

export function shortForm(value: string): string {
  return value.length > SHORT_HEAD + SHORT_TAIL ? `${value.slice(0, SHORT_HEAD)}…${value.slice(-SHORT_TAIL)}` : value;
}
