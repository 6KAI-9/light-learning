// Language items: everything the app says or shows comes from these (LNG-1, CONTRACTS §4).
// Each item is one whole unit of speech. Nothing here joins items or words (VOI-3).

export interface LanguageItem {
  key: string;
  category: string;
  text: string;
  slots: { name: string; kind: string }[];
  speech: {
    spoken_text: string;
    no_number_text: string | null;
    audio: string | null;
    routes: ('device' | 'prerendered')[];
  };
  review: {
    status: 'reviewed' | 'machine_translated';
    reviewer_initials: string | null;
    reviewed_on: string | null;
    source_hash: string;
  };
  placeholder: boolean;
}

export type SlotValues = Record<string, string | number>;

export interface SpokenLine {
  key: string;
  lang: string;
  /** The complete sentence for the phone's own voice, if this item has that route. */
  deviceText: string | null;
  /** The pre-rendered clip of a complete sentence, if this item has one. */
  clipUrl: string | null;
  /** The spoken sentence has slots (a number, name or date), so the phone's voice should say the values (ADR-0032). */
  slotted?: boolean;
}

export interface LanguageBundle {
  language: string;
  speechLang: string;
  text(key: string, values?: SlotValues): string;
  spoken(key: string, values?: SlotValues): SpokenLine;
  has(key: string): boolean;
}

export interface LanguageBundleInput {
  packId: string;
  language: string;
  speechLang: string;
  items: LanguageItem[];
  fallbackItems?: LanguageItem[];
  fallbackPackId?: string;
  fallbackSpeechLang?: string;
}

const SLOT = /\{([a-z_]+)\}/g;

function fill(template: string, values: SlotValues | undefined): string | null {
  let complete = true;
  const filled = template.replace(SLOT, (_, name: string) => {
    const value = values?.[name];
    if (value === undefined) {
      complete = false;
      return '';
    }
    return String(value);
  });
  return complete ? filled : null;
}

export function createLanguageBundle(input: LanguageBundleInput): LanguageBundle {
  const own = new Map(input.items.map((item) => [item.key, item]));
  const fallback = new Map((input.fallbackItems ?? []).map((item) => [item.key, item]));

  const find = (key: string) => {
    const item = own.get(key);
    if (item) return { item, packId: input.packId, lang: input.speechLang };
    const backup = fallback.get(key);
    if (!backup) return null;
    return {
      item: backup,
      packId: input.fallbackPackId ?? input.packId,
      lang: input.fallbackSpeechLang ?? input.speechLang,
    };
  };

  return {
    language: input.language,
    speechLang: input.speechLang,
    has: (key) => own.has(key) || fallback.has(key),
    text(key, values) {
      const found = find(key);
      if (!found) return `[${key}]`;
      return fill(found.item.text, values) ?? found.item.speech.no_number_text ?? '';
    },
    spoken(key, values) {
      const found = find(key);
      if (!found) return { key, lang: input.speechLang, deviceText: null, clipUrl: null };
      const { speech } = found.item;
      const deviceText = speech.routes.includes('device')
        ? (fill(speech.spoken_text, values) ?? (speech.no_number_text || null))
        : null;
      const clipUrl =
        speech.routes.includes('prerendered') && speech.audio ? `/packs/${found.packId}/${speech.audio}` : null;
      return { key, lang: found.lang, deviceText, clipUrl, slotted: new RegExp(SLOT.source).test(speech.spoken_text) };
    },
  };
}
