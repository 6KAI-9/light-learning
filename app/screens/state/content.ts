// Loads what the student flow reads from packs: words from language packs and opportunities
// from the district's data pack (LNG-1). Packs are stored on the phone first.
import type { DataPack, PackDocument, PackOpportunity, PackQuestion, PackStep, SourceRef } from '../../core';
import { createLanguageBundle, type LanguageBundle, type LanguageItem } from '../../providers/language';
import {
  isAudioFile,
  type DataPackEntry,
  type LanguagePackEntry,
  type PackIndex,
  type PackStore,
} from '../../providers/packs';
import { fetchInBackground, waitForConnectionOrPause } from './background-fetch';

export const FALLBACK_LANGUAGE = 'en';

export interface DocumentRecord extends PackDocument {
  name_key: string;
  where_key: string;
}

export interface StepRecord extends PackStep {
  text_key: string;
}

export interface OpportunityRecord extends PackOpportunity {
  name_key: string;
  explanation_key: string;
  official_url: string;
  where_type: string;
  where_text_en: string;
  /** ADR-0042 fields. Packs built before it lack them: a missing one counts as empty or false. */
  streams?: string[];
  pwd_relevant?: boolean;
  girls_only?: boolean;
  exam_needed?: boolean;
  geographic_scope?: string;
  documents: DocumentRecord[];
  pathway_steps: StepRecord[];
}

export interface QuestionRecord extends PackQuestion {
  prompt_key: string;
}

export interface LoadedPack extends DataPack {
  opportunities: OpportunityRecord[];
  questions: QuestionRecord[];
  manifest: DataPack['manifest'] & { demo_clock?: string; fixture?: boolean; district?: string; state?: string };
}

export type ConditionSource = SourceRef;

/** Told whether each pack is completely on the phone, for "Ready offline" (§4.5). */
export type PackTracker = (packId: string, complete: boolean) => void;

const background = new AbortController();
const started = new Set<string>();

/** Stops every background fetch. Called when the app shuts down. */
export function stopBackgroundFetches(): void {
  background.abort();
}

/**
 * The words and data are stored before the screen opens. The audio arrives afterwards, in the
 * background, and "Ready offline" waits for it (APP-1, CONTRACTS §4.5).
 */
async function requirePack(
  store: PackStore,
  packId: string,
  hash: string,
  track: PackTracker,
  quiet = false,
): Promise<void> {
  await store.ensurePack(packId, hash, undefined, { include: (file) => !isAudioFile(file) });
  const key = `${packId}@${hash}${quiet ? '#quiet' : ''}`;
  if (started.has(key)) return;
  if (!quiet) track(packId, false);
  started.add(key);
  void fetchInBackground({
    ensure: () => store.ensurePack(packId, hash),
    report: (complete) => {
      if (!quiet) track(packId, complete);
    },
    waitToRetry: () => waitForConnectionOrPause(background.signal),
  });
}

async function languageItems(store: PackStore, entry: LanguagePackEntry, district: string | null, track: PackTracker) {
  await requirePack(store, entry.pack_id, entry.content_hash, track);
  const ui = await store.readJson<{ items: LanguageItem[] }>(entry.pack_id, 'ui.json');
  if (!district) return ui.items;
  const local = await store
    .readJson<{ items: LanguageItem[] }>(entry.pack_id, `district-${district}.json`)
    .catch(() => ({ items: [] as LanguageItem[] }));
  return [...ui.items, ...local.items];
}

export async function loadBundle(
  store: PackStore,
  index: PackIndex,
  language: string,
  district: string | null,
  track: PackTracker,
): Promise<LanguageBundle> {
  const chosen = index.language_packs.find((pack) => pack.language === language);
  if (!chosen) throw new Error(`no pack for language ${language}`);
  const fallback = index.language_packs.find((pack) => pack.language === FALLBACK_LANGUAGE);
  const items = await languageItems(store, chosen, district, track);
  const useFallback = fallback && fallback.pack_id !== chosen.pack_id;
  return createLanguageBundle({
    packId: chosen.pack_id,
    language,
    speechLang: chosen.speech_lang,
    items,
    fallbackItems: useFallback ? await languageItems(store, fallback, district, track) : [],
    fallbackPackId: fallback?.pack_id,
    fallbackSpeechLang: fallback?.speech_lang,
  });
}

export async function loadDataPack(store: PackStore, entry: DataPackEntry, track: PackTracker): Promise<LoadedPack> {
  await requirePack(store, entry.pack_id, entry.content_hash, track);
  const [manifest, opportunities, questions] = await Promise.all([
    store.readJson<LoadedPack['manifest']>(entry.pack_id, 'manifest.json'),
    store.readJson<{ opportunities: OpportunityRecord[] }>(entry.pack_id, 'opportunities.json'),
    store.readJson<{ questions: QuestionRecord[] }>(entry.pack_id, 'questions.json'),
  ]);
  return { manifest, opportunities: opportunities.opportunities, questions: questions.questions };
}

/** "Where to go" (PTH-1): the language item when a pack has it, else the English source text. */
export function whereLine(
  bundle: Pick<LanguageBundle, 'has'> | null,
  record: Pick<OpportunityRecord, 'opportunity_id' | 'where_text_en'>,
): { key: string; hasItem: boolean; fallbackText: string } {
  const key = `opp.${record.opportunity_id}.where`;
  return { key, hasItem: bundle?.has(key) ?? false, fallbackText: record.where_text_en };
}

/**
 * English and Hindi ship with the app, so they are stored on the phone too, even when the student uses
 * another language. A family can then hear the summary in either one with no network (FAM-1). This
 * never holds up "Ready offline", which covers only what the student chose.
 */
export async function prefetchBundledLanguages(store: PackStore, index: PackIndex): Promise<void> {
  for (const entry of index.language_packs.filter((pack) => pack.bundled)) {
    await requirePack(store, entry.pack_id, entry.content_hash, () => undefined, true).catch(() => undefined);
  }
}
