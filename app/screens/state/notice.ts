// The landing page's notice strip (UI-2): the pack's nearest upcoming deadline. Dates come from the
// engine's timing output and the injected clock, never from the screen's own arithmetic (TIM-1, TIM-2).
import { evaluateOpportunities, fixedClock, type Clock } from '../../core';
import { isAudioFile, type DataPackEntry, type PackStore } from '../../providers/packs';
import { regionChoices } from './newest-pack';
import { createProfileState } from './profile-state';
import type { LoadedPack, OpportunityRecord } from './content';

export interface Notice {
  /** Identifies this notice, so dismissing it hides only it. */
  id: string;
  opportunity: Pick<OpportunityRecord, 'opportunity_id' | 'name_key'> & { name_en: string };
  closesOn: string;
}

/** The pack's own clock when it is a fixture or demo pack, otherwise the injected one. */
function clockFor(pack: LoadedPack, demo: boolean, base: Clock): Clock {
  return (pack.manifest.fixture || demo) && pack.manifest.demo_clock ? fixedClock(pack.manifest.demo_clock) : base;
}

type NamedOpportunity = OpportunityRecord & { name_en?: string };

/** The open or closing-soon opportunity that closes first, counting a window that closes today. */
export function nearestDeadline(pack: LoadedPack, now: string): Notice | null {
  // Timing does not depend on the answers, so an empty profile is enough to read every opportunity's dates.
  const input = createProfileState('').input;
  const best = evaluateOpportunities(input, pack, now)
    .results.filter((result) => (result.timing.state === 'open_now' || result.timing.state === 'closing_soon') && result.timing.closes_on !== null && (result.timing.days_to_close ?? -1) >= 0)
    .sort((a, b) => (a.timing.closes_on as string).localeCompare(b.timing.closes_on as string) || a.opportunity_id.localeCompare(b.opportunity_id))[0];
  if (!best?.timing.closes_on) return null;
  const record = pack.opportunities.find((item) => item.opportunity_id === best.opportunity_id) as NamedOpportunity | undefined;
  if (!record) return null;
  return {
    id: `${record.opportunity_id}@${best.timing.closes_on}`,
    opportunity: { opportunity_id: record.opportunity_id, name_key: record.name_key, name_en: record.name_en ?? record.opportunity_id },
    closesOn: best.timing.closes_on,
  };
}

async function readPack(store: PackStore, entry: DataPackEntry): Promise<LoadedPack> {
  await store.ensurePack(entry.pack_id, entry.content_hash, undefined, { include: (file) => !isAudioFile(file) });
  const [manifest, opportunities, questions] = await Promise.all([
    store.readJson<LoadedPack['manifest']>(entry.pack_id, 'manifest.json'),
    store.readJson<{ opportunities: OpportunityRecord[] }>(entry.pack_id, 'opportunities.json'),
    store.readJson<{ questions: LoadedPack['questions'] }>(entry.pack_id, 'questions.json'),
  ]);
  return { manifest, opportunities: opportunities.opportunities, questions: questions.questions };
}

export interface LandingFacts {
  notice: Notice | null;
  /** Verified opportunities per pack `type`, across the packs read. Empty when none were read. */
  counts: Record<string, number>;
}

/** Opportunities per type. Every opportunity in a pack has an official source behind it (ADR-0003), so they count as verified. */
export function countByType(packs: Pick<LoadedPack, 'opportunities'>[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const pack of packs) {
    for (const item of pack.opportunities) {
      if (item.type) counts[item.type] = (counts[item.type] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * The nearest deadline and the counts by type, across the districts a visitor could still choose, or in
 * the chosen district's pack. Only text files are fetched, so this never downloads audio. Returns nothing
 * when the packs are not on the phone and there is no network.
 */
export async function findLandingFacts(
  store: PackStore,
  entries: DataPackEntry[],
  district: string | null,
  loaded: LoadedPack | null,
  demo: boolean,
  clock: Clock,
): Promise<LandingFacts> {
  try {
    const packs: { pack: LoadedPack; clock: Clock }[] = [];
    if (district && loaded) packs.push({ pack: loaded, clock: clockFor(loaded, demo, clock) });
    else {
      for (const entry of regionChoices(entries)) {
        const pack = await readPack(store, entry);
        packs.push({ pack, clock: clockFor(pack, demo, clock) });
      }
    }
    const found = packs.map(({ pack, clock: packClock }) => nearestDeadline(pack, packClock.now())).filter((notice): notice is Notice => notice !== null);
    return {
      notice: found.sort((a, b) => a.closesOn.localeCompare(b.closesOn) || a.id.localeCompare(b.id))[0] ?? null,
      counts: countByType(packs.map((item) => item.pack)),
    };
  } catch {
    return { notice: null, counts: {} };
  }
}

/** A notice is hidden only when it is the very one that was dismissed (same opportunity and closing date). */
export function isDismissed(notice: Pick<Notice, 'id'>, dismissedId: string | null): boolean {
  return dismissedId !== null && notice.id === dismissedId;
}
