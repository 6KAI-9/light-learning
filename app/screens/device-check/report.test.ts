import { describe, expect, test } from 'vitest';
import {
  EMPTY_RESULTS,
  buildReport,
  parseAndroidVersion,
  promptWithoutTapVerdict,
  speechVerdict,
  voiceTierAdvice,
  type CheckResults,
  type DeviceFacts,
  type SpeechCheck,
} from './report';

const heardOffline: SpeechCheck = {
  started: true,
  errorCode: null,
  startMs: 120,
  voiceCount: 2,
  localVoiceCount: 1,
  voiceName: 'Test voice',
  offline: true,
  heard: 'yes',
};

const device: DeviceFacts = {
  androidVersion: '13',
  androidVersionSource: 'client_hints',
  model: 'Test phone',
  browser: 'Chrome 140',
  memoryGb: 2,
  cpuCores: 8,
  screen: '360x800',
  installed: true,
  online: false,
};

describe('speechVerdict', () => {
  test('a voice heard in airplane mode counts as working offline', () => {
    expect(speechVerdict(heardOffline)).toBe('works_offline');
  });

  test('a voice heard while online proves nothing about offline use', () => {
    expect(speechVerdict({ ...heardOffline, offline: false })).toBe('works_online_only_tested');
  });

  test('a start event alone is not proof: the tester must say they heard it', () => {
    expect(speechVerdict({ ...heardOffline, heard: null })).toBe('needs_answer');
  });

  test('not hearing it is a failure even when the browser reported a start', () => {
    expect(speechVerdict({ ...heardOffline, heard: 'no' })).toBe('failed');
  });

  test('a speech error is a failure', () => {
    expect(speechVerdict({ ...heardOffline, started: false, errorCode: 'not-allowed', heard: null })).toBe('failed');
  });

  test('an untested language is reported as untested', () => {
    expect(speechVerdict(undefined)).toBe('not_tested');
  });
});

describe('voiceTierAdvice (ROADMAP §10)', () => {
  const withSpeech = (speech: CheckResults['speech']): CheckResults => ({ ...EMPTY_RESULTS, speech });

  test('English and Hindi both heard offline: device speech can lead', () => {
    expect(voiceTierAdvice(withSpeech({ en: heardOffline, hi: heardOffline }))).toBe('device_speech');
  });

  test('Telugu is not required for device speech to lead', () => {
    const silentTelugu = { ...heardOffline, heard: 'no' as const };
    expect(voiceTierAdvice(withSpeech({ en: heardOffline, hi: heardOffline, te: silentTelugu }))).toBe('device_speech');
  });

  test('English or Hindi failing means pre-rendered audio is needed', () => {
    expect(voiceTierAdvice(withSpeech({ en: heardOffline, hi: { ...heardOffline, heard: 'no' } }))).toBe('prerender');
  });

  test('Hindi heard only while online leaves the answer open', () => {
    expect(voiceTierAdvice(withSpeech({ en: heardOffline, hi: { ...heardOffline, offline: false } }))).toBe('incomplete');
  });
});

describe('promptWithoutTapVerdict', () => {
  const check = { started: true, errorCode: null, startMs: 100, heard: 'yes' as const };

  test('needs both the immediate and the delayed screen change to be heard', () => {
    expect(promptWithoutTapVerdict({ ...EMPTY_RESULTS, autoSpeak: { after_tap: check, delayed: check } })).toBe('yes');
  });

  test('a blocked delayed prompt is a no', () => {
    const blocked = { ...check, started: false, errorCode: 'not-allowed', heard: null };
    expect(promptWithoutTapVerdict({ ...EMPTY_RESULTS, autoSpeak: { after_tap: check, delayed: blocked } })).toBe('no');
  });

  test('the page-load case does not decide it, because the app can ask for a first tap', () => {
    const blocked = { ...check, started: false, errorCode: 'not-allowed', heard: null };
    const autoSpeak = { after_tap: check, delayed: check, on_load: blocked };
    expect(promptWithoutTapVerdict({ ...EMPTY_RESULTS, autoSpeak })).toBe('yes');
  });

  test('stays open until both are answered', () => {
    expect(promptWithoutTapVerdict({ ...EMPTY_RESULTS, autoSpeak: { after_tap: check } })).toBe('incomplete');
  });
});

describe('parseAndroidVersion', () => {
  test('uses the client-hint version when the browser gives one', () => {
    expect(parseAndroidVersion('Mozilla/5.0 (Linux; Android 10; K)', 'Android', '13.0.0')).toEqual({
      version: '13',
      source: 'client_hints',
    });
  });

  test('does not trust the frozen "Android 10; K" user agent', () => {
    expect(parseAndroidVersion('Mozilla/5.0 (Linux; Android 10; K)', undefined, undefined)).toEqual({
      version: null,
      source: 'unknown',
    });
  });

  test('reads a full user agent from an older browser', () => {
    expect(parseAndroidVersion('Mozilla/5.0 (Linux; Android 9; SM-J400F)', undefined, undefined)).toEqual({
      version: '9',
      source: 'user_agent',
    });
  });

  test('a laptop has no Android version', () => {
    expect(parseAndroidVersion('Mozilla/5.0 (X11; Linux x86_64)', 'Linux', '6.1.0')).toEqual({
      version: null,
      source: 'not_android',
    });
  });
});

describe('buildReport', () => {
  test('states each language result and the advice in plain lines', () => {
    const results: CheckResults = { ...EMPTY_RESULTS, speech: { en: heardOffline, hi: heardOffline } };
    const report = buildReport(results, device, '2026-11-18T20:00:00+05:30');
    expect(report).toContain('Android: 13 (client_hints)');
    expect(report).toContain('English speech: works_offline');
    expect(report).toContain('Hindi speech: works_offline');
    expect(report).toContain('Telugu speech: not_tested');
    expect(report).toContain('Voice tier advice for this device: device_speech');
  });
});
