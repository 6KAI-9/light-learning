import type { DataPackEntry } from '../../providers/packs';

/** The data pack entry for a district with the highest numeric version (ADR-0031), or undefined. */
export function newestPackFor(entries: readonly DataPackEntry[], district: string): DataPackEntry | undefined {
  let best: DataPackEntry | undefined;
  for (const entry of entries) {
    if (entry.district !== district) continue;
    if (!best || entry.version > best.version) best = entry;
  }
  return best;
}

/** One entry per district, each the newest pack for that district, in first-listed district order. */
export function regionChoices(entries: readonly DataPackEntry[]): DataPackEntry[] {
  const districts = [...new Set(entries.map((entry) => entry.district))];
  return districts.flatMap((district) => newestPackFor(entries, district) ?? []);
}
