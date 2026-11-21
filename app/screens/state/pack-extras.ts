// The Useful Links and FAQ rows a data pack carries (NAV-2, NAV-3, ADR-0042). Both files are stored on the phone with the pack,
// so both pages work offline. A pack built before ADR-0042 has neither file; the pages then show what they can without it.
import { useEffect, useState } from 'react';
import { useApp } from './AppContext';

export interface PackLinkRow {
  link_id: string;
  url: string;
  geographic_scope: string;
  state: string | null;
  /** A Lucide icon name in kebab case; blank or unknown shows the plain link icon. */
  icon?: string | null;
  sort_order: number;
  name_key: string;
  description_key: string;
}

export interface PackFaqRow {
  faq_id: string;
  group: string;
  sort_order: number;
  question_key: string;
  answer_key: string;
}

export const FAQ_GROUPS = ['getting_started', 'privacy_safety', 'eligibility', 'documents', 'for_teachers', 'for_families', 'accessibility'] as const;

/** National links always; a state link only when the pack's own state is its state. In the pack's sort order. */
export function visibleLinks(links: readonly PackLinkRow[], packState: string | undefined): PackLinkRow[] {
  return links
    .filter((link) => link.geographic_scope !== 'state' || (packState !== undefined && link.state === packState))
    .sort((a, b) => a.sort_order - b.sort_order || a.link_id.localeCompare(b.link_id));
}

/** The questions under their group headings: the seven groups in their fixed order, each in sort order. Empty groups are left out. */
export function groupFaq(rows: readonly PackFaqRow[]): { group: string; rows: PackFaqRow[] }[] {
  const known = new Set<string>(FAQ_GROUPS);
  const order = [...FAQ_GROUPS, ...[...new Set(rows.map((row) => row.group))].filter((group) => !known.has(group))];
  return order
    .map((group) => ({ group, rows: rows.filter((row) => row.group === group).sort((a, b) => a.sort_order - b.sort_order || a.faq_id.localeCompare(b.faq_id)) }))
    .filter((entry) => entry.rows.length > 0);
}

/** Reads one JSON file of the active data pack from the phone. `null` until it is read; an empty list when the pack has no such file. */
function usePackRows<T>(file: string, field: string): T[] | null {
  const { services, pack } = useApp();
  const [rows, setRows] = useState<T[] | null>(null);
  const packId = pack?.manifest.pack_id;
  useEffect(() => {
    if (!packId) {
      setRows([]);
      return;
    }
    let active = true;
    services.packs
      .readJson<Record<string, T[]>>(packId, file)
      .then((json) => active && setRows(json[field] ?? []))
      .catch(() => active && setRows([]));
    return () => {
      active = false;
    };
  }, [file, field, packId, services.packs]);
  return rows;
}

export const usePackLinks = () => usePackRows<PackLinkRow>('links.json', 'links');
export const usePackFaq = () => usePackRows<PackFaqRow>('faq.json', 'faq');
