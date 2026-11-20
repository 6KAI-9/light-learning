// Words for the shell and landing page. A key the loaded language pack has is used as is; until the
// data sheet has a row for a new key, the English fallback shows (never a bare [key]).
import { useAppOptional } from '../state/AppContext';

export type Values = Record<string, string | number>;
export type Label = (key: string, fallback: string, values?: Values) => string;

export function fill(template: string, values?: Values): string {
  return template.replace(/\{([a-z_]+)\}/g, (whole, name: string) => (values && name in values ? String(values[name]) : whole));
}

export function useLabel(): Label {
  const app = useAppOptional();
  const bundle = app?.bundle ?? null;
  return (key, fallback, values) => (bundle?.has(key) ? bundle.text(key, values) : fill(fallback, values));
}
