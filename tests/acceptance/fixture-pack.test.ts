// The fixture packs meet CONTRACTS §7, and their hand-worked tables agree with the contract's rules.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { conditionOutcome, statusOf, timingState } from './support/fixture-oracle';
import type { Answer, Condition, TimingRow } from './support/fixture-oracle';

const ROOT = path.resolve('tests/fixtures');
const PACKS = path.join(ROOT, 'packs');
const TODAY = '2026-11-23';

/* eslint-disable @typescript-eslint/no-explicit-any -- these tests read free-form JSON files */
const read = (...parts: string[]): any => JSON.parse(readFileSync(path.join(...parts), 'utf8'));
const sha = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

const ONE = 'fixture_district_one-v1';
const TWO = 'fixture_district_two-v1';
const opportunities: any[] = read(PACKS, ONE, 'opportunities.json').opportunities;
const questions: any[] = read(PACKS, ONE, 'questions.json').questions;
const personas: any[] = read(PACKS, ONE, 'personas.json').personas;
const byLetter = (letter: string) => opportunities.find((o) => o.opportunity_id === `opp_fixture_${letter}`);
const asha = personas.find((p) => p.persona_id === 'per_fixture_asha');
const allConditions: any[] = opportunities.flatMap((o) => o.conditions);

function listFiles(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, base) : [path.relative(base, full)];
  });
}

describe('CONTRACTS §7.2 table, copied by hand', () => {
  const TABLE: [string, string, string, boolean][] = [
    ['a', 'eligible', 'open_now', false],
    ['b', 'near', 'closing_soon', false],
    ['c', 'near', 'rolling', false],
    ['d', 'near', 'opens_later', false],
    ['e', 'not_eligible', 'closed_this_cycle', false],
    ['f', 'not_eligible', 'closed_this_cycle', false],
    ['g', 'need_info', 'open_now', false],
    ['h', 'need_info', 'opens_later', true],
    ['i', 'eligible', 'closed_this_cycle', true],
    ['j', 'not_eligible', 'rolling', true],
    ['k', 'need_info', 'open_now', true],
    ['l', 'eligible', 'closing_soon', true],
    ['m', 'eligible', 'rolling', false],
    ['n', 'eligible', 'open_now', false],
    ['o', 'near', 'open_now', false],
  ];

  test.each(TABLE)('opportunity %s is %s, %s, flagged %s for Asha', (letter, status, timing, flagged) => {
    const row = asha.expected.find((e: any) => e.opportunity_id === `opp_fixture_${letter}`);
    expect(row.expected_status).toBe(status);
    expect(row.expected_timing_state).toBe(timing);
    expect(byLetter(letter).sensitive).toBe(flagged);
  });

  test('the flag reasons cover each class and the document route', () => {
    expect(byLetter('h').sensitive_reasons).toEqual(['income']);
    expect(byLetter('i').sensitive_reasons).toEqual(['caste']);
    expect(byLetter('j').sensitive_reasons).toEqual(['disability']);
    expect(byLetter('k').sensitive_reasons).toEqual(['religion_minority']);
    expect(byLetter('l').sensitive_reasons).toEqual(['income']);
    expect(byLetter('b').documents.map((d: any) => d.reveals_sensitive)).toEqual(['none', 'none']);
  });
});

describe('hand-worked results agree with the contract rules', () => {
  test.each([ONE, TWO])('every persona row in %s', (packId) => {
    const pack: any[] = read(PACKS, packId, 'opportunities.json').opportunities;
    for (const persona of read(PACKS, packId, 'personas.json').personas) {
      expect(persona.expected.map((e: any) => e.opportunity_id).sort()).toEqual(pack.map((o) => o.opportunity_id).sort());
      for (const row of persona.expected) {
        const opportunity = pack.find((o) => o.opportunity_id === row.opportunity_id);
        const label = `${persona.persona_id} ${row.opportunity_id}`;
        const worked = statusOf(opportunity.conditions as Condition[], persona.answers as Record<string, Answer>, TODAY);
        expect(worked.status, label).toBe(row.expected_status);
        expect(worked.gaps, label).toEqual(row.expected_gap_condition_ids);
        expect(timingState(opportunity.timing_rows as TimingRow[], TODAY), label).toBe(row.expected_timing_state);
        expect(row.working_note, label).not.toBe('');
      }
    }
  });

  test('every operator case, and each operator has pass, fail and unknown', () => {
    const { rules } = read(ROOT, 'cases', 'operators.json');
    const seen = new Map<string, Set<string>>();
    for (const rule of rules) {
      const condition = { ...rule, condition_id: 'cond_x', group_id: 'grp_x', field_id: 'f_x', fix_type: 'action' };
      for (const item of rule.cases) {
        expect(conditionOutcome(condition, item.answer, TODAY), `${rule.operator}: ${item.note}`).toBe(item.expected);
        seen.set(rule.operator, (seen.get(rule.operator) ?? new Set()).add(item.expected));
      }
    }
    const OPERATORS = 'eq neq in not_in contains_any contains_none is_true is_false gte gt lte lt between age_gte age_gt age_lte age_lt age_between has_document';
    expect([...seen.keys()].sort()).toEqual(OPERATORS.split(' ').sort());
    for (const [operator, outcomes] of seen) expect([...outcomes].sort(), operator).toEqual(['fail', 'pass', 'unknown']);
  });
});

describe('CONTRACTS §7.3 coverage', () => {
  const expected: any[] = personas.flatMap((p) => p.expected);

  test('statuses, both not_eligible paths, timing states, kinds and fix types', () => {
    expect(new Set(expected.map((e) => e.expected_status))).toEqual(new Set(['eligible', 'near', 'need_info', 'not_eligible']));
    expect(new Set(expected.map((e) => e.expected_timing_state))).toEqual(
      new Set(['open_now', 'closing_soon', 'rolling', 'opens_later', 'closed_this_cycle']),
    );
    const rows: any[] = opportunities.flatMap((o) => o.timing_rows);
    expect(new Set(rows.map((r) => r.timing_kind))).toEqual(new Set(['announced_window', 'rolling', 'listed_open', 'last_cycle']));
    expect(new Set(allConditions.map((c) => c.fix_type))).toEqual(new Set(['document', 'action', 'wait', 'exam', 'cannot_change']));
    expect(byLetter('e').conditions.every((c: any) => c.fix_type !== 'cannot_change')).toBe(true);
    expect(byLetter('f').conditions.some((c: any) => c.fix_type === 'cannot_change')).toBe(true);
  });

  test('date boundaries: blank forms, 14 days, day 0 and D+15', () => {
    expect(byLetter('n').timing_rows[0]).toMatchObject({ opens_on: null, closes_on: '2027-01-02' });
    expect(byLetter('o').timing_rows[0]).toMatchObject({ opens_on: '2026-11-18', closes_on: null });
    expect(byLetter('b').timing_rows[0].closes_on).toBe('2026-12-07');
    expect(byLetter('l').timing_rows[0]).toMatchObject({ opens_on: TODAY, closes_on: TODAY });
    expect(byLetter('p').timing_rows[0].closes_on).toBe('2026-12-08');
  });

  test('answer states and the required personas', () => {
    const states = new Set(personas.flatMap((p) => Object.values<any>(p.answers).map((a) => a.state)));
    expect(states).toEqual(new Set(['answered', 'unknown', 'prefer_not_to_say']));
    expect(personas.some((p) => Object.keys(p.answers).length === 0)).toBe(true);
    expect(personas.length).toBeGreaterThanOrEqual(4);
    const birth = (p: any) => p.answers.f_birth_month?.value as string | undefined;
    expect(personas.some((p) => (birth(p) ?? '') > '2008-11')).toBe(true);
    expect(personas.some((p) => birth(p) !== undefined && birth(p)! < '2008-11')).toBe(true);
    expect(personas.some((p) => p.answers.f_can_relocate?.value === false)).toBe(true);
    const sensitiveFields = questions.filter((q) => q.tier === 3 && q.field_id !== 'f_fixture_unused_sensitive').map((q) => q.field_id);
    expect(personas.some((p) => sensitiveFields.every((f) => p.answers[f]?.state === 'prefer_not_to_say'))).toBe(true);
  });

  test('interview: tiers, a follow-up, a useless question and an unneeded sensitive one', () => {
    expect(new Set(questions.map((q) => q.tier))).toEqual(new Set([1, 2, 3]));
    expect(questions.filter((q) => q.tier === 2)).toHaveLength(1);
    const used = new Set(allConditions.map((c) => c.field_id));
    const field = (id: string) => questions.find((q) => q.question_id === id).field_id;
    expect(used.has(field('q_fixture_never_asked'))).toBe(false);
    expect(used.has(field('q_fixture_sensitive_unneeded'))).toBe(false);
    const followUp = questions.find((q) => q.question_id === 'q_fixture_work_hours');
    expect(followUp).toMatchObject({ depends_on_field: 'f_fixture_works', depends_on_values: ['true'] });
    for (const q of questions) expect(q.sensitive_class !== 'none', q.question_id).toBe(q.tier === 3);
  });

  test('every §2.3 outcome has a sheet variant, and each overlay exists', () => {
    const { variants } = read(ROOT, 'sheets', 'variants.json');
    expect(new Set(variants.map((v: any) => v.expect.result))).toEqual(new Set(['build_fails', 'excluded', 'link_dropped', 'warning']));
    for (const variant of variants) {
      expect(variant.changed_tabs.length, variant.id).toBeGreaterThan(0);
      for (const tab of variant.changed_tabs) expect(existsSync(path.join(ROOT, 'sheets', 'variants', variant.id, `${tab}.csv`))).toBe(true);
    }
  });
});

describe('CONTRACTS §7.1 marking and §3.2 JSON forms', () => {
  test.each([ONE, TWO])('%s is marked as a fixture', (packId) => {
    expect(read(PACKS, packId, 'manifest.json').fixture).toBe(true);
    for (const o of read(PACKS, packId, 'opportunities.json').opportunities) {
      expect(o.name_en.startsWith('FIXTURE')).toBe(true);
      expect(o.opportunity_id).toMatch(/^opp_fixture_[a-z0-9_]+$/);
      expect(o.official_url.startsWith('https://fixture.invalid/')).toBe(true);
      expect(['FIXTURE amount', 'none']).toContain(o.benefit_text);
      expect(o.verified_by).toEqual(['FX', 'FY']);
      const sources = [o.source, ...o.conditions, ...o.documents, ...o.pathway_steps, ...o.timing_rows, ...o.learning_links]
        .map((item: any) => item.source ?? item);
      for (const source of sources) {
        expect(source.url.startsWith('https://fixture.invalid/')).toBe(true);
        expect(source.quote.startsWith('FIXTURE QUOTE:')).toBe(true);
      }
    }
  });

  test('values use the ADR-0020 JSON forms', () => {
    for (const o of opportunities) {
      expect(typeof o.needs_relocation).toBe('boolean');
      expect(Array.isArray(o.stages) && Array.isArray(o.trade_tags)).toBe(true);
      for (const d of o.documents) expect(typeof d.required).toBe('boolean');
    }
    for (const c of allConditions) {
      const form = c.value === null ? 'null' : Array.isArray(c.value) ? 'array' : typeof c.value;
      const wanted: Record<string, string> = {
        eq: 'string', neq: 'string', in: 'array', not_in: 'array', contains_any: 'array', contains_none: 'array',
        is_true: 'null', is_false: 'null', has_document: 'null',
      };
      expect(form, c.condition_id).toBe(wanted[c.operator] ?? 'number');
      expect(c.value_2 === null || typeof c.value_2 === 'number').toBe(true);
    }
  });
});

describe('manifests and the pack index', () => {
  const index = read(PACKS, 'index.json');
  const ids: string[] = [...index.data_packs, ...index.language_packs].map((p: any) => p.pack_id);

  test('the index lists each pack with its real hash', () => {
    expect(ids.sort()).toEqual([ONE, TWO, 'lang-en-v1', 'lang-hi-v1', 'lang-qaa-v1'].sort());
    for (const entry of [...index.data_packs, ...index.language_packs]) {
      expect(entry.fixture).toBe(true);
      expect(entry.content_hash).toBe(read(PACKS, entry.pack_id, 'manifest.json').content_hash);
    }
  });

  test.each(['fixture_district_one-v1', 'fixture_district_two-v1', 'lang-en-v1', 'lang-hi-v1', 'lang-qaa-v1'])(
    '%s lists every file with the right size and hash',
    (packId) => {
      const dir = path.join(PACKS, packId);
      const manifest = read(dir, 'manifest.json');
      expect(manifest.files.map((f: any) => f.path).sort()).toEqual(listFiles(dir).filter((f) => f !== 'manifest.json').sort());
      for (const file of manifest.files) {
        const body = readFileSync(path.join(dir, file.path));
        expect(body.length, file.path).toBe(file.bytes);
        expect(sha(body), file.path).toBe(file.sha256);
      }
      const lines = [...manifest.files].sort((x: any, y: any) => (x.path < y.path ? -1 : 1)).map((f: any) => `${f.path}\n${f.sha256}\n`);
      expect(manifest.content_hash).toBe(sha(lines.join('')));
    },
  );
});

describe('CONTRACTS §4 and §7.4 language packs', () => {
  const itemsOf = (packId: string): any[] =>
    read(PACKS, packId, 'manifest.json')
      .files.filter((f: any) => f.path.endsWith('.json'))
      .flatMap((f: any) => read(PACKS, packId, f.path).items);
  const en = itemsOf('lang-en-v1');
  const keys = new Set(en.map((item) => item.key));

  test('English has every key the main pack needs', () => {
    const needed = [
      'common.dont_know', 'common.prefer_not_to_say', 'timing.last_cycle', 'district.fixture_district_one.name',
      ...['open_now', 'closing_soon', 'rolling', 'opens_later', 'closed_this_cycle'].map((s) => `timing.${s}`),
      ...questions.flatMap((q) => [q.prompt_key, ...q.options.map((o: any) => o.label_key)]),
      ...opportunities.flatMap((o) => [
        `opp.${o.opportunity_id}.name`, o.explanation_key,
        ...o.conditions.filter((c: any) => c.fix_type !== 'cannot_change').map((c: any) => `cond.${c.condition_id}.step`),
        ...o.documents.flatMap((d: any) => [`doc.${d.document_id}.name`, `doc.${d.document_id}.where`]),
        ...o.pathway_steps.map((s: any) => `step.${s.step_id}.text`),
      ]),
    ];
    expect(needed.filter((key) => !keys.has(key))).toEqual([]);
  });

  test('Hindi and the stub cover the same keys, marked as §7.4 says', () => {
    const hi = itemsOf('lang-hi-v1');
    const qaa = itemsOf('lang-qaa-v1');
    expect(new Set(hi.map((i) => i.key))).toEqual(keys);
    expect(new Set(qaa.map((i) => i.key))).toEqual(keys);
    for (const item of hi) expect(item.text.startsWith('FIXTURE'), item.key).toBe(true);
    for (const item of qaa) {
      expect(item.text).toBe(`[qaa] ${item.key}`);
      expect(item.speech.routes).toEqual([]);
      expect(item.speech.audio).toBeNull();
    }
  });

  test('voice routes: each kind exists, audio files exist, slots have a number-free sentence', () => {
    const routeKinds = new Set(en.map((item) => item.speech.routes.join('+')));
    expect(routeKinds).toEqual(new Set(['device', 'prerendered', 'device+prerendered', '']));
    for (const item of en) {
      expect(item.review.status).toBe('machine_translated');
      if (item.speech.audio) expect(existsSync(path.join(PACKS, 'lang-en-v1', item.speech.audio)), item.key).toBe(true);
      if (item.slots.length) {
        expect(item.speech.no_number_text, item.key).toBeTruthy();
        expect(item.speech.no_number_text, item.key).not.toMatch(/[{}0-9]/);
      }
    }
  });

  test('name_spoken is the name item spoken in full', () => {
    for (const entry of read(PACKS, 'index.json').language_packs) {
      const manifest = read(PACKS, entry.pack_id, 'manifest.json');
      const item = itemsOf(entry.pack_id).find((i) => i.key === manifest.name_item);
      expect(entry.name_spoken).toBe(item.speech.spoken_text);
    }
  });

  test('the placeholder variant has exactly one placeholder item', () => {
    const dir = path.join(ROOT, 'variants', 'placeholder', 'lang-en-v1');
    const manifest = read(dir, 'manifest.json');
    const items: any[] = read(dir, 'ui.json').items;
    expect(manifest.has_placeholders).toBe(true);
    expect(manifest.placeholder_items).toEqual(items.filter((i) => i.placeholder).map((i) => i.key));
    expect(manifest.placeholder_items).toHaveLength(1);
  });
});

test('the committed fixtures are exactly what the generator writes', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'fixtures-'));
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'src', 'generate.mjs'), out]);
    for (const folder of ['packs', 'variants', 'sheets', 'cases']) {
      const made = listFiles(path.join(out, folder)).sort();
      expect(listFiles(path.join(ROOT, folder)).sort()).toEqual(made);
      for (const file of made) {
        expect(readFileSync(path.join(ROOT, folder, file)).equals(readFileSync(path.join(out, folder, file))), file).toBe(true);
      }
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
