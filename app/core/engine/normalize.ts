// Pack values may arrive as JSON types or in their CSV form (CONTRACTS §0, §2). Reading them in
// one place means "no" can never be mistaken for a truthy value.

export function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string' && value !== '') return value.split('|');
  return [];
}

export function asBoolean(value: unknown): boolean {
  return value === true || value === 'yes' || value === 'true';
}

export function asNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
