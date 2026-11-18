// Strict readers for pack values (CONTRACTS §3.2, ADR-0020). The build converts sheet values, so
// the engine accepts only the JSON forms. A raw CSV form such as "no" is refused loudly here,
// because reading it quietly could change who sees an opportunity.

export function readList(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value as string[];
  throw new TypeError('Pack value must be an array of strings or null (CONTRACTS §3.2).');
}

export function readBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  throw new TypeError('Pack value must be a boolean (CONTRACTS §3.2).');
}

/** A limit in a condition. Anything but a finite number leaves the condition unknown. */
export function readLimit(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
