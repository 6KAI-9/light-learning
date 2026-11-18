// Direct browser checks for the device-check page. This page exists to test the raw
// platform, so unlike the student screens it does not go through the voice provider.
import {
  EMPTY_RESULTS,
  parseAndroidVersion,
  type CheckResults,
  type ClipCheck,
  type DeviceFacts,
  type LanguageCode,
  type RecognitionLanguage,
  type StorageCheck,
} from './report';

export const SPEECH_SAMPLES: Record<LanguageCode, { tag: string; text: string }> = {
  en: { tag: 'en-IN', text: 'This is a voice test on this phone.' },
  hi: { tag: 'hi-IN', text: 'यह इस फ़ोन पर आवाज़ की जाँच है।' },
  te: { tag: 'te-IN', text: 'ఇది ఈ ఫోన్‌లో వాయిస్ పరీక్ష.' },
};

const VOICE_WAIT_MS = 3000;
const START_TIMEOUT_MS = 6000;
const LISTEN_TIMEOUT_MS = 12000;
const RESULTS_KEY = 'll.device-check.v1';
const PENDING_KEY = 'll.device-check.on-load';
const DB_NAME = 'll-device-check';

export interface SpeakOutcome {
  started: boolean;
  errorCode: string | null;
  startMs: number | null;
  voiceCount: number;
  localVoiceCount: number;
  voiceName: string | null;
}

export const speechAvailable = (): boolean => 'speechSynthesis' in window;

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const finish = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      clearTimeout(timer);
      resolve(window.speechSynthesis.getVoices());
    };
    const timer = setTimeout(finish, VOICE_WAIT_MS);
    window.speechSynthesis.addEventListener('voiceschanged', finish);
  });
}

const matchesLanguage = (voice: SpeechSynthesisVoice, code: LanguageCode): boolean =>
  voice.lang.toLowerCase().replace('_', '-').startsWith(code);

// Chrome can drop an utterance that nothing references before it finishes speaking.
let activeUtterance: SpeechSynthesisUtterance | null = null;

export async function speakSample(code: LanguageCode): Promise<SpeakOutcome> {
  const sample = SPEECH_SAMPLES[code];
  const noSpeech = { started: false, startMs: null, voiceCount: 0, localVoiceCount: 0, voiceName: null };
  if (!speechAvailable()) return { ...noSpeech, errorCode: 'speech_not_supported' };

  const voices = (await loadVoices()).filter((voice) => matchesLanguage(voice, code));
  const voice =
    voices.find((v) => v.localService && v.lang.replace('_', '-') === sample.tag) ??
    voices.find((v) => v.localService) ??
    voices[0] ??
    null;
  const facts = {
    voiceCount: voices.length,
    localVoiceCount: voices.filter((v) => v.localService).length,
    voiceName: voice?.name ?? null,
  };

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(sample.text);
    utterance.lang = voice?.lang ?? sample.tag;
    if (voice) utterance.voice = voice;
    activeUtterance = utterance;
    const startedAt = performance.now();
    const finish = (started: boolean, errorCode: string | null) => {
      clearTimeout(timer);
      resolve({ ...facts, started, errorCode, startMs: started ? performance.now() - startedAt : null });
    };
    const timer = setTimeout(() => {
      window.speechSynthesis.cancel();
      finish(false, 'no_start_within_6s');
    }, START_TIMEOUT_MS);
    utterance.onstart = () => finish(true, null);
    utterance.onerror = (event) => finish(false, event.error);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    if (activeUtterance !== utterance) finish(false, 'replaced');
  });
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

function recognitionConstructor(): (new () => RecognitionLike) | null {
  const scope = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export const recognitionAvailable = (): boolean => recognitionConstructor() !== null;

export function listenOnce(
  code: RecognitionLanguage,
): Promise<{ transcript: string; errorCode: string | null }> {
  const Recognition = recognitionConstructor();
  if (!Recognition) return Promise.resolve({ transcript: '', errorCode: 'not_supported' });
  return new Promise((resolve) => {
    const recognition = new Recognition();
    recognition.lang = SPEECH_SAMPLES[code].tag;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    let transcript = '';
    let errorCode: string | null = null;
    const timer = setTimeout(() => {
      errorCode = 'no_result_within_12s';
      recognition.abort();
    }, LISTEN_TIMEOUT_MS);
    recognition.onresult = (event) => {
      transcript = event.results[0]?.[0]?.transcript ?? '';
    };
    recognition.onerror = (event) => {
      errorCode = event.error;
    };
    recognition.onend = () => {
      clearTimeout(timer);
      resolve({ transcript, errorCode });
    };
    recognition.start();
  });
}

function toneWavUrl(): string {
  const rate = 8000;
  const samples = rate;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i += 1) {
    view.setInt16(44 + i * 2, Math.sin((2 * Math.PI * 440 * i) / rate) * 12000, true);
  }
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

export async function playClip(): Promise<Pick<ClipCheck, 'played' | 'errorCode'>> {
  const url = toneWavUrl();
  const audio = new Audio(url);
  audio.addEventListener('ended', () => URL.revokeObjectURL(url), { once: true });
  try {
    await audio.play();
    return { played: true, errorCode: null };
  } catch (error) {
    URL.revokeObjectURL(url);
    return { played: false, errorCode: error instanceof DOMException ? error.name : 'play_failed' };
  }
}

function openMarkerDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('marker');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function markerRequest<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = run(db.transaction('marker', mode).objectStore('marker'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const toMb = (bytes: number | undefined): number | null =>
  bytes === undefined ? null : Math.round(bytes / 1_000_000);

export async function checkStorage(): Promise<StorageCheck> {
  let indexedDbWorks = false;
  let keptAfterReload: boolean | null = null;
  try {
    const db = await openMarkerDb();
    const existing = await markerRequest<unknown>(db, 'readonly', (store) => store.get('marker'));
    // The marker from an earlier visit is what shows data survived a reload.
    keptAfterReload = existing === 'kept' ? true : null;
    await markerRequest(db, 'readwrite', (store) => store.put('kept', 'marker'));
    indexedDbWorks = (await markerRequest<unknown>(db, 'readonly', (store) => store.get('marker'))) === 'kept';
    db.close();
  } catch {
    // A browser that blocks IndexedDB is a result to report, so the check carries on.
  }
  const storage = navigator.storage;
  const persistentGranted = storage?.persist ? await storage.persist().catch(() => null) : null;
  const estimate = storage?.estimate ? await storage.estimate().catch(() => null) : null;
  return {
    persistentGranted,
    quotaMb: toMb(estimate?.quota),
    usageMb: toMb(estimate?.usage),
    indexedDb: indexedDbWorks,
    keptAfterReload,
    cacheStorage: 'caches' in window,
  };
}

interface UserAgentData {
  platform?: string;
  brands?: { brand: string; version: string }[];
  getHighEntropyValues?(hints: string[]): Promise<{ platformVersion?: string; model?: string }>;
}

export async function readDeviceFacts(): Promise<DeviceFacts> {
  const nav = navigator as Navigator & { userAgentData?: UserAgentData; deviceMemory?: number };
  const hints = await nav.userAgentData?.getHighEntropyValues?.(['platformVersion', 'model']).catch(() => undefined);
  const android = parseAndroidVersion(nav.userAgent, nav.userAgentData?.platform, hints?.platformVersion);
  const brand = nav.userAgentData?.brands?.find((b) => /Chrome|Edge|Opera|Samsung/i.test(b.brand));
  return {
    androidVersion: android.version,
    androidVersionSource: android.source,
    model: hints?.model || null,
    browser: brand ? `${brand.brand} ${brand.version}` : nav.userAgent,
    memoryGb: nav.deviceMemory ?? null,
    cpuCores: nav.hardwareConcurrency ?? null,
    screen: `${window.screen.width}x${window.screen.height}`,
    installed: window.matchMedia('(display-mode: standalone)').matches,
    online: nav.onLine,
  };
}

// Device-check answers must survive the reloads the test itself asks for. They hold no
// student data.
export function loadResults(): CheckResults {
  try {
    const saved = window.localStorage.getItem(RESULTS_KEY);
    return saved ? { ...EMPTY_RESULTS, ...(JSON.parse(saved) as Partial<CheckResults>) } : EMPTY_RESULTS;
  } catch {
    return EMPTY_RESULTS;
  }
}

export function saveResults(results: CheckResults): void {
  try {
    window.localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
  } catch {
    // Without storage the results stay on screen for this visit, which is still usable.
  }
}

export function clearResults(): void {
  try {
    window.localStorage.removeItem(RESULTS_KEY);
  } catch {
    // Nothing was saved, so there is nothing to clear.
  }
}

export function markSpeakOnNextLoad(): void {
  window.sessionStorage.setItem(PENDING_KEY, '1');
}

export function takeSpeakOnLoad(): boolean {
  const pending = window.sessionStorage.getItem(PENDING_KEY) === '1';
  window.sessionStorage.removeItem(PENDING_KEY);
  return pending;
}
