// What the device check found, and what it means for the voice tier (ADR-0004, PRD Q4).
// Pure logic with no browser access, so the verdicts can be unit tested.

export type LanguageCode = 'en' | 'hi' | 'te';
export type RecognitionLanguage = 'en' | 'hi';
export type Answer = 'yes' | 'no' | null;
export type AutoSpeakKind = 'after_tap' | 'delayed' | 'on_load';

export const LANGUAGE_LABEL: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'Hindi',
  te: 'Telugu',
};

export interface SpeechCheck {
  started: boolean;
  errorCode: string | null;
  startMs: number | null;
  voiceCount: number;
  localVoiceCount: number;
  voiceName: string | null;
  offline: boolean;
  heard: Answer;
}

export interface AutoSpeakCheck {
  started: boolean;
  errorCode: string | null;
  startMs: number | null;
  heard: Answer;
}

export interface RecognitionCheck {
  supported: boolean;
  gotWords: boolean;
  errorCode: string | null;
  offline: boolean;
  correct: Answer;
}

export interface StorageCheck {
  persistentGranted: boolean | null;
  quotaMb: number | null;
  usageMb: number | null;
  indexedDb: boolean;
  keptAfterReload: boolean | null;
  cacheStorage: boolean;
}

export interface ClipCheck {
  played: boolean;
  errorCode: string | null;
  heard: Answer;
}

export interface CheckResults {
  speech: Partial<Record<LanguageCode, SpeechCheck>>;
  autoSpeak: Partial<Record<AutoSpeakKind, AutoSpeakCheck>>;
  recognition: Partial<Record<RecognitionLanguage, RecognitionCheck>>;
  storage: StorageCheck | null;
  clip: ClipCheck | null;
  clipWithoutTap: ClipCheck | null;
}

export const EMPTY_RESULTS: CheckResults = {
  speech: {},
  autoSpeak: {},
  recognition: {},
  storage: null,
  clip: null,
  clipWithoutTap: null,
};

export interface DeviceFacts {
  androidVersion: string | null;
  androidVersionSource: AndroidVersionSource;
  model: string | null;
  browser: string;
  memoryGb: number | null;
  cpuCores: number | null;
  screen: string;
  installed: boolean;
  online: boolean;
}

export type SpeechVerdict =
  | 'works_offline'
  | 'works_online_only_tested'
  | 'needs_answer'
  | 'failed'
  | 'not_tested';

export function speechVerdict(check: SpeechCheck | undefined): SpeechVerdict {
  if (!check) return 'not_tested';
  if (check.heard === 'no' || check.errorCode !== null || !check.started) return 'failed';
  if (check.heard === null) return 'needs_answer';
  return check.offline ? 'works_offline' : 'works_online_only_tested';
}

export type VoiceTierAdvice = 'device_speech' | 'prerender' | 'incomplete';

/** Telugu is left out on purpose: pre-rendering is only its fallback (ROADMAP §10). */
export function voiceTierAdvice(results: CheckResults): VoiceTierAdvice {
  const verdicts = [speechVerdict(results.speech.en), speechVerdict(results.speech.hi)];
  if (verdicts.includes('failed')) return 'prerender';
  return verdicts.every((verdict) => verdict === 'works_offline') ? 'device_speech' : 'incomplete';
}

export type TriState = 'yes' | 'no' | 'incomplete';

function autoSpeakWorked(check: AutoSpeakCheck | undefined): TriState {
  if (!check) return 'incomplete';
  if (check.heard === 'no' || check.errorCode !== null || !check.started) return 'no';
  return check.heard === 'yes' ? 'yes' : 'incomplete';
}

/** Every screen change in the app follows a tap, so these two cases decide INT-1. */
export function promptWithoutTapVerdict(results: CheckResults): TriState {
  const outcomes = [autoSpeakWorked(results.autoSpeak.after_tap), autoSpeakWorked(results.autoSpeak.delayed)];
  if (outcomes.includes('no')) return 'no';
  return outcomes.every((outcome) => outcome === 'yes') ? 'yes' : 'incomplete';
}

export type AndroidVersionSource = 'client_hints' | 'user_agent' | 'not_android' | 'unknown';

export function parseAndroidVersion(
  userAgent: string,
  platform: string | undefined,
  platformVersion: string | undefined,
): { version: string | null; source: AndroidVersionSource } {
  if (platform === 'Android' && platformVersion) {
    return { version: platformVersion.split('.')[0] ?? platformVersion, source: 'client_hints' };
  }
  const match = /Android (\d+)(?:\.\d+)*; ([^;)]+)/.exec(userAgent);
  if (!match) return { version: null, source: /Android/.test(userAgent) ? 'unknown' : 'not_android' };
  // Chrome freezes its user agent at "Android 10; K", which says nothing about the phone.
  if (match[2]?.trim() === 'K') return { version: null, source: 'unknown' };
  return { version: match[1] ?? null, source: 'user_agent' };
}

function clipLine(check: ClipCheck | null): string {
  if (!check) return 'not_tested';
  if (check.errorCode) return `failed (${check.errorCode})`;
  return `played=${check.played} heard=${check.heard ?? 'not answered'}`;
}

function autoSpeakLine(check: AutoSpeakCheck | undefined): string {
  if (!check) return 'not_tested';
  const start = check.startMs === null ? 'no start' : `started in ${Math.round(check.startMs)} ms`;
  return `${start}; error=${check.errorCode ?? 'none'}; heard=${check.heard ?? 'not answered'}`;
}

function speechLine(code: LanguageCode, check: SpeechCheck | undefined): string {
  const verdict = speechVerdict(check);
  if (!check) return `${LANGUAGE_LABEL[code]} speech: ${verdict}`;
  const start = check.startMs === null ? 'no start' : `started in ${Math.round(check.startMs)} ms`;
  const voices = `${check.voiceCount} voices, ${check.localVoiceCount} on device`;
  const network = check.offline ? 'offline' : 'online';
  return `${LANGUAGE_LABEL[code]} speech: ${verdict} (${network}; ${start}; ${voices}; error=${check.errorCode ?? 'none'})`;
}

function recognitionLine(code: RecognitionLanguage, check: RecognitionCheck | undefined): string {
  const label = `${LANGUAGE_LABEL[code]} recognition`;
  if (!check) return `${label}: not_tested`;
  if (!check.supported) return `${label}: not_supported`;
  const network = check.offline ? 'offline' : 'online';
  return `${label}: words=${check.gotWords} correct=${check.correct ?? 'not answered'} error=${check.errorCode ?? 'none'} (${network})`;
}

function storageLines(storage: StorageCheck | null): string[] {
  if (!storage) return ['Storage: not_tested'];
  return [
    `Storage persistent: ${storage.persistentGranted ?? 'unknown'}`,
    `Storage quota: ${storage.quotaMb ?? 'unknown'} MB, used ${storage.usageMb ?? 'unknown'} MB`,
    `IndexedDB write and read: ${storage.indexedDb}`,
    `IndexedDB kept after reload: ${storage.keptAfterReload ?? 'not checked yet'}`,
    `Cache storage: ${storage.cacheStorage}`,
  ];
}

/** Plain text to paste into docs/STATE.md. It never contains recognised words. */
export function buildReport(results: CheckResults, device: DeviceFacts, checkedAt: string): string {
  return [
    `Light Learning device check, ${checkedAt}`,
    `Android: ${device.androidVersion ?? 'unknown'} (${device.androidVersionSource})`,
    `Model: ${device.model ?? 'unknown'}`,
    `Browser: ${device.browser}`,
    `Memory: ${device.memoryGb ?? 'unknown'} GB, CPU cores: ${device.cpuCores ?? 'unknown'}, screen: ${device.screen}`,
    `Installed to home screen: ${device.installed}`,
    `Online now: ${device.online}`,
    speechLine('en', results.speech.en),
    speechLine('hi', results.speech.hi),
    speechLine('te', results.speech.te),
    `Prompt right after a tap: ${autoSpeakLine(results.autoSpeak.after_tap)}`,
    `Prompt 6 s after a tap: ${autoSpeakLine(results.autoSpeak.delayed)}`,
    `Prompt on page load with no tap: ${autoSpeakLine(results.autoSpeak.on_load)}`,
    `Prompts speak on a screen change without a fresh tap: ${promptWithoutTapVerdict(results)}`,
    recognitionLine('en', results.recognition.en),
    recognitionLine('hi', results.recognition.hi),
    ...storageLines(results.storage),
    `Audio clip on tap: ${clipLine(results.clip)}`,
    `Audio clip 6 s after a tap: ${clipLine(results.clipWithoutTap)}`,
    `Voice tier advice for this device: ${voiceTierAdvice(results)}`,
  ].join('\n');
}
