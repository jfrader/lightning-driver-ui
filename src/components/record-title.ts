export function recordTitle(label: string, id: string) {
  return `${label} ${id.slice(0, 8)}…${id.slice(-6)}`;
}
