// What the Discover screen reads and keeps: the pack's records by ID, the student's own region, the words each opportunity
// is searched by, and the filters, kept per profile and pack so leaving to read an opportunity does not undo them.
import { useCallback, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import {
  answeredDisability,
  regionChanged,
  startingFilters,
  type DiscoverFilters,
  type DiscoverRecord,
  type FilterContext,
  type Region,
} from '../state/discover';
import { regionChoices } from '../state/newest-pack';

const saved = new Map<string, DiscoverFilters>();

export function useDiscoverData() {
  const { pack, bundle, index, settings, session } = useApp();
  const own = useMemo<Region>(() => {
    const district = pack?.manifest.district ?? settings.district ?? '';
    const state = pack?.manifest.state ?? index?.data_packs.find((entry) => entry.district === district)?.state ?? '';
    return { state, district };
  }, [index, pack, settings.district]);

  const records = useMemo(() => new Map<string, DiscoverRecord>((pack?.opportunities ?? []).map((record) => [record.opportunity_id, record])), [pack]);

  // The words each opportunity is found by: its name and explanation in the student's own language, worked out once per language.
  const searchable = useMemo(() => {
    const words = new Map<string, string>();
    for (const record of pack?.opportunities ?? []) {
      const parts = [record.name_key, record.explanation_key].map((key) => (bundle?.has(key) ? bundle.text(key) : ''));
      if (!bundle?.has(record.name_key)) parts.push((record as { name_en?: string }).name_en ?? '');
      words.set(record.opportunity_id, parts.join(' '));
    }
    return words;
  }, [bundle, pack]);

  const context = useMemo<FilterContext>(
    () => ({ records, pack: own, words: (record) => searchable.get(record.opportunity_id) ?? '' }),
    [own, records, searchable],
  );

  const regions = useMemo(() => {
    const choices = regionChoices(index?.data_packs ?? []);
    return {
      states: [...new Set(choices.map((entry) => entry.state).filter((code): code is string => Boolean(code)))],
      districts: choices.map((entry) => entry.district),
    };
  }, [index]);

  const key = `${session?.profile.profile_id ?? ''}@${pack?.manifest.pack_id ?? ''}`;
  const [filters, setFilters] = useState<DiscoverFilters>(
    () => saved.get(key) ?? startingFilters(own, session && pack ? answeredDisability(session.state.input, pack.questions) : false),
  );
  const change = useCallback(
    (next: DiscoverFilters | ((current: DiscoverFilters) => DiscoverFilters)) =>
      setFilters((current) => {
        const value = typeof next === 'function' ? next(current) : next;
        saved.set(key, value);
        return value;
      }),
    [key],
  );

  return { own, records, context, regions, filters, change, regionIsOwn: !regionChanged(filters, own) };
}
