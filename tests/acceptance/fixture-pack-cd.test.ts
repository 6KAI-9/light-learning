// The fixture packs meet ADR-0042 (phases C and D), and the hand-worked tables the e2e specs use agree with the pack's own data.
// This checks the FIXTURE; the real pack's data checks are core-tools' (tests/data/pack). Nothing here reads the app.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { FILTER_SETS, GIRL_SEE_ALL, GIRL_SHOWN, GIRL_STATUS, GIRL_TAB_COUNTS, TAB_TYPES } from '../e2e/support/discover-tables';

/* eslint-disable @typescript-eslint/no-explicit-any -- these tests read free-form JSON files */
const PACKS = path.resolve('tests/fixtures/packs');
const read = (...parts: string[]): any => JSON.parse(readFileSync(path.join(PACKS, ...parts), 'utf8'));
const ONE = 'fixture_district_one-v1';
const TWO = 'fixture_district_two-v1';
const TYPES = ['scholarship', 'apprenticeship', 'entrance_exam', 'iti_seat', 'polytechnic_seat', 'internship', 'free_course', 'certification'];
const STREAMS = ['science', 'commerce', 'arts_humanities', 'technical'];
const GROUPS = ['getting_started', 'privacy_safety', 'eligibility', 'documents', 'for_teachers', 'for_families', 'accessibility'];
const REQUIRED_FAQ = ['data_safe', 'why_category_income', 'forgot_pin', 'is_official', 'works_offline'].map((id) => `faq_fixture_${id}`);
const OFFICIAL = ['gov.in', 'nic.in', 'ac.in'];

const itemsOf = (code: string): Map<string, any> => {
  const dir = `lang-${code}-v1`;
  const map = new Map<string, any>();
  for (const file of read(dir, 'manifest.json').files.filter((f: any) => f.path.endsWith('.json'))) {
    for (const item of read(dir, file.path).items) map.set(item.key, item);
  }
  return map;
};

describe.each([ONE, TWO])('%s carries the ADR-0042 opportunity fields', (packId) => {
  const opportunities: any[] = read(packId, 'opportunities.json').opportunities;

  test('every opportunity has exactly one known category and the four filter fields', () => {
    for (const o of opportunities) {
      expect(TYPES, o.opportunity_id).toContain(o.type);
      expect(Array.isArray(o.streams) && o.streams.every((s: string) => STREAMS.includes(s)), o.opportunity_id).toBe(true);
      expect(typeof o.pwd_relevant, o.opportunity_id).toBe('boolean');
      expect(typeof o.girls_only, o.opportunity_id).toBe('boolean');
      expect(typeof o.exam_needed, o.opportunity_id).toBe('boolean');
    }
  });

  test('girls_only and exam_needed follow the CONTRACTS 3.2 rule', () => {
    for (const o of opportunities) {
      const groups = new Map<string, any[]>();
      for (const c of o.conditions) groups.set(c.group_id, [...(groups.get(c.group_id) ?? []), c]);
      const girls = [...groups.values()].some((alt) => alt.every((c) => c.field_id === 'f_gender' && c.operator === 'eq' && c.value === 'female'));
      expect(o.girls_only, `${o.opportunity_id} girls_only`).toBe(girls);
      const exam = o.type === 'entrance_exam' || o.conditions.some((c: any) => c.fix_type === 'exam');
      expect(o.exam_needed, `${o.opportunity_id} exam_needed`).toBe(exam);
    }
  });

  test('a pwd_relevant opportunity tests a field whose sensitive class is disability', () => {
    const questions: any[] = read(packId, 'questions.json').questions;
    const disabilityFields = new Set(questions.filter((q) => q.sensitive_class === 'disability').map((q) => q.field_id));
    for (const o of opportunities.filter((x) => x.pwd_relevant)) {
      expect(o.conditions.some((c: any) => disabilityFields.has(c.field_id)), o.opportunity_id).toBe(true);
    }
  });

  test('the manifest and the index entry name the pack\'s state', () => {
    const manifest = read(packId, 'manifest.json');
    expect(manifest.state).toMatch(/^fixture_state/);
    expect(read('index.json').data_packs.find((p: any) => p.pack_id === packId).state).toBe(manifest.state);
  });
});

describe('the discovery district (row 53, 54, 55 fixtures)', () => {
  const opportunities: any[] = read(TWO, 'opportunities.json').opportunities;
  const ira = read(TWO, 'personas.json').personas.find((p: any) => p.persona_id === 'per_fixture_two_ira');
  const byLetter = (letter: string) => opportunities.find((o) => o.opportunity_id === `opp_fixture_${letter}`);
  const expectedOf = (letter: string) => ira.expected.find((e: any) => e.opportunity_id === `opp_fixture_${letter}`);

  test('at least one category has no verified opportunity, and the two the specs rely on are free courses and certifications', () => {
    const present = new Set(opportunities.map((o) => o.type));
    expect(present.has('free_course')).toBe(false);
    expect(present.has('certification')).toBe(false);
    for (const type of ['scholarship', 'entrance_exam', 'iti_seat', 'polytechnic_seat', 'apprenticeship', 'internship']) expect(present.has(type), type).toBe(true);
  });

  test('at least two PwD opportunities, a girls-only one, an exam one, and streams', () => {
    expect(opportunities.filter((o) => o.pwd_relevant).length).toBeGreaterThanOrEqual(2);
    expect(opportunities.filter((o) => o.girls_only)).toHaveLength(1);
    expect(opportunities.filter((o) => o.exam_needed).length).toBeGreaterThanOrEqual(2);
    expect(opportunities.filter((o) => o.streams.length > 0).length).toBeGreaterThanOrEqual(3);
  });

  test('doc_udid_card is on a condition of each PwD opportunity and reveals disability', () => {
    for (const o of opportunities.filter((x) => x.pwd_relevant)) {
      expect(o.conditions.some((c: any) => c.field_id === 'doc_udid_card' && c.operator === 'has_document'), o.opportunity_id).toBe(true);
      const udid = o.documents.find((d: any) => d.document_id === 'doc_udid_card');
      expect(udid?.reveals_sensitive, o.opportunity_id).toBe('disability');
      expect(o.sensitive, o.opportunity_id).toBe(true);
    }
  });

  test('a national and a state opportunity exist, so the region filter has something to keep and to drop', () => {
    expect(opportunities.find((o) => o.geographic_scope === 'national')?.opportunity_id).toBe('opp_fixture_two_i');
    expect(opportunities.find((o) => o.geographic_scope === 'state')).toMatchObject({ opportunity_id: 'opp_fixture_two_j', state: 'fixture_state_two' });
  });

  test('the shown set and the statuses in the e2e tables are the girl personas\' hand-worked ones', () => {
    const letters = opportunities.map((o) => o.opportunity_id.replace('opp_fixture_', ''));
    expect(letters.sort()).toEqual(Object.keys(GIRL_STATUS).sort());
    for (const letter of letters) expect(expectedOf(letter).expected_status, letter).toBe(GIRL_STATUS[letter]);
    const shown = letters.filter((l) => GIRL_STATUS[l] !== 'not_eligible');
    expect(shown.sort()).toEqual([...GIRL_SHOWN].sort());
    expect(letters.filter((l) => GIRL_STATUS[l] === 'not_eligible').sort()).toEqual([...GIRL_SEE_ALL].sort());
  });

  test('every filter set in the e2e tables follows from the pack\'s flags and the hand-worked timing states', () => {
    const timing = (letter: string) => expectedOf(letter).expected_timing_state as string;
    const flag = (letter: string, field: string) => byLetter(letter)[field];
    const shown = [...GIRL_SHOWN];
    const sorted = (list: readonly string[]) => [...list].sort();
    expect(sorted(shown.filter((l) => flag(l, 'girls_only')))).toEqual(sorted(FILTER_SETS.girlsOnly));
    expect(sorted(shown.filter((l) => flag(l, 'pwd_relevant')))).toEqual(sorted(FILTER_SETS.pwd));
    expect(sorted(shown.filter((l) => !flag(l, 'exam_needed')))).toEqual(sorted(FILTER_SETS.noExam));
    expect(sorted(shown.filter((l) => timing(l) === 'closing_soon'))).toEqual(sorted(FILTER_SETS.closing14));
    expect(sorted(shown.filter((l) => ['opens_later', 'closed_this_cycle'].includes(timing(l)) && ['eligible', 'near'].includes(GIRL_STATUS[l] ?? '')))).toEqual(sorted(FILTER_SETS.prepareNow));
    for (const letter of FILTER_SETS.openNowIn) expect(timing(letter), letter).toBe('open_now');
    for (const letter of FILTER_SETS.openNowOut) expect(timing(letter), letter).toBe('opens_later');
    const withStream = (stream: string) => shown.filter((l) => flag(l, 'streams').length === 0 || flag(l, 'streams').includes(stream));
    expect(sorted(withStream('science'))).toEqual(sorted(FILTER_SETS.science));
    expect(sorted(withStream('technical'))).toEqual(sorted(FILTER_SETS.technical));
    expect(sorted(withStream('commerce'))).toEqual(sorted(FILTER_SETS.commerce));
    expect(sorted(shown.filter((l) => flag(l, 'geographic_scope') === 'national'))).toEqual(sorted(FILTER_SETS.otherRegion));
  });

  test('the tab counts in the e2e tables follow from the statuses and the opportunity types', () => {
    const tabOf = (type: string): string =>
      ({ scholarship: 'ui.cat_scholarships', entrance_exam: 'ui.cat_exams', iti_seat: 'ui.cat_admissions', polytechnic_seat: 'ui.cat_admissions', free_course: 'ui.cat_courses', certification: 'ui.cat_certifications', apprenticeship: 'ui.cat_apprenticeships', internship: 'ui.cat_internships' })[type]!;
    const tally = (keys: string[]): [number, number, number] => {
      const counts: [number, number, number] = [0, 0, 0];
      for (const o of opportunities) {
        const letter = o.opportunity_id.replace('opp_fixture_', '');
        if (keys.length > 0 && !keys.includes(tabOf(o.type))) continue;
        if (GIRL_STATUS[letter] === 'eligible') counts[0] += 1;
        if (GIRL_STATUS[letter] === 'near') counts[1] += 1;
        if (GIRL_STATUS[letter] === 'need_info') counts[2] += 1;
      }
      return counts;
    };
    for (const tab of TAB_TYPES) {
      expect(GIRL_TAB_COUNTS[tab.key], tab.key).toEqual(tally(tab.key === 'ui.cat_for_you' ? [] : [tab.key]));
      const members = opportunities.filter((o) => tab.key === 'ui.cat_for_you' || tabOf(o.type) === tab.key).map((o) => o.opportunity_id.replace('opp_fixture_', ''));
      expect(members.sort(), tab.key).toEqual([...tab.members].sort());
    }
  });
});

describe('Useful Links and FAQ fixtures (rows 57 and 58)', () => {
  const en = itemsOf('en');
  const hi = itemsOf('hi');

  describe.each([ONE, TWO])('%s', (packId) => {
    test('links: unique, https, official or fixture host, dated, initialled, with English and Hindi text', () => {
      const links: any[] = read(packId, 'links.json').links;
      expect(new Set(links.map((l) => l.link_id)).size).toBe(links.length);
      for (const link of links) {
        const url = new URL(link.url);
        expect(url.protocol, link.link_id).toBe('https:');
        expect(link.url.startsWith('https://fixture.invalid/') || OFFICIAL.some((s) => url.hostname === s || url.hostname.endsWith(`.${s}`)), link.link_id).toBe(true);
        expect(link.date_checked, link.link_id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(link.verified_by, link.link_id).toEqual(['FX', 'FY']);
        expect(['national', 'state']).toContain(link.geographic_scope);
        expect(link.geographic_scope === 'state' ? link.state : null, link.link_id).toBe(link.state);
        for (const key of [link.name_key, link.description_key]) {
          expect(en.get(key)?.text, key).toBeTruthy();
          expect(hi.get(key)?.text, `${key} in Hindi`).toBeTruthy();
          expect(hi.get(key).text, key).not.toBe(en.get(key).text);
        }
      }
      expect(links.filter((l) => l.geographic_scope === 'national').length).toBe(8);
      expect(links.filter((l) => l.geographic_scope === 'state').map((l) => l.state)).toEqual(['fixture_state_two', 'fixture_state_two']);
    });

    test('FAQ: 15 to 20 questions, all seven groups, the five required ones, every text in English and Hindi, no digits without a source', () => {
      const faq: any[] = read(packId, 'faq.json').faq;
      expect(faq.length).toBeGreaterThanOrEqual(15);
      expect(faq.length).toBeLessThanOrEqual(20);
      expect(new Set(faq.map((f) => f.group))).toEqual(new Set(GROUPS));
      for (const id of REQUIRED_FAQ) expect(faq.map((f) => f.faq_id), id).toContain(id);
      for (const entry of faq) {
        for (const key of [entry.question_key, entry.answer_key]) {
          expect(en.get(key)?.text, key).toBeTruthy();
          expect(hi.get(key)?.text, `${key} in Hindi`).toBeTruthy();
        }
        if (/\d/.test(en.get(entry.answer_key).text)) expect(entry.source_url, entry.faq_id).toBeTruthy();
        expect(en.get(entry.answer_key).text.startsWith('FIXTURE answer:'), entry.faq_id).toBe(true);
        expect(en.get(entry.answer_key).speech.spoken_text, `${entry.faq_id} is spoken as its whole text`).toBe(en.get(entry.answer_key).text);
      }
      for (const group of GROUPS) expect(en.get(`ui.faq_group_${group}`)?.text, group).toBeTruthy();
    });
  });

  test('the discovery district\'s pack names its state in both language packs', () => {
    for (const items of [en, hi]) {
      expect(items.get('state.fixture_state.name')?.text).toBeTruthy();
      expect(items.get('state.fixture_state_two.name')?.text).toBeTruthy();
    }
  });
});
