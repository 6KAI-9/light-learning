import { describe, expect, test } from 'vitest';
import { evaluateOpportunities } from './evaluate';
import { DEMO_NOW } from '../clock';
import { answered, ashaProfile, condition, day, fixturePack, opportunity, timing } from '../testing/fixture-pack';
import type { DataPack, PackQuestion } from '../types';

const ids = (letters: string) => letters.split('').map((letter) => `opp_fixture_${letter}`);

function packWithCards(): DataPack {
  const pack = fixturePack();
  const cards: PackQuestion = {
    question_id: 'q_interest',
    field_id: 'f_interest',
    value_type: 'multi_enum',
    tier: 2,
    sensitive_class: 'none',
    priority: 1,
    options: [
      { option_id: 'opt_card_wiring', value: 'wiring', interest_tags: ['FIXTURE Electrician'] },
      { option_id: 'opt_card_farming', value: 'farming', interest_tags: ['FIXTURE Farming', 'FIXTURE Dairy'] },
    ],
  };
  pack.questions = [...pack.questions, cards];
  for (const opp of pack.opportunities) {
    if (opp.opportunity_id === 'opp_fixture_n') opp.trade_tags = ['FIXTURE Electrician'];
    if (opp.opportunity_id === 'opp_fixture_j') opp.trade_tags = ['FIXTURE Dairy', 'FIXTURE Other'];
  }
  return pack;
}

describe('[row 4] evaluation result (ENG-1, ENG-4, §1.6)', () => {
  test('carries the clock and pack identity, with one result per opportunity in pack order', () => {
    const pack = fixturePack();
    const result = evaluateOpportunities(ashaProfile(), pack, DEMO_NOW);
    expect(result.evaluated_at).toBe(DEMO_NOW);
    expect(result.pack_id).toBe('fixture_district_one-v1');
    expect(result.pack_hash).toBe('fixture-hash');
    expect(result.results.map((r) => r.opportunity_id)).toEqual(pack.opportunities.map((o) => o.opportunity_id));
    expect(result.results[7]).toMatchObject({ opportunity_id: 'opp_fixture_h', sensitive: true, visible: true });
  });

  test('counts match the hand-worked §7.2 table', () => {
    expect(evaluateOpportunities(ashaProfile(), fixturePack(), DEMO_NOW).counts).toEqual({
      eligible: 5,
      near: 4,
      need_info: 3,
      not_eligible: 3,
    });
  });

  test('the same input gives an identical output and leaves the input untouched', () => {
    const profile = ashaProfile();
    const pack = fixturePack();
    const before = JSON.stringify([profile, pack]);
    const first = evaluateOpportunities(profile, pack, DEMO_NOW);
    const second = evaluateOpportunities(profile, pack, DEMO_NOW);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(JSON.stringify([profile, pack])).toBe(before);
  });

  test('finishes all fixture opportunities in under 100 ms', () => {
    const pack = fixturePack();
    const start = performance.now();
    evaluateOpportunities(ashaProfile(), pack, DEMO_NOW);
    expect(performance.now() - start).toBeLessThan(100);
  });

  test('uses the injected clock: a later instant changes the timing state', () => {
    // A closes on D+30 (23 Dec), 14 days after 9 Dec. B closed on D+14 (7 Dec).
    const later = evaluateOpportunities(ashaProfile(), fixturePack(), '2026-12-09T11:00:00+05:30');
    expect(later.results[0]?.timing.state).toBe('closing_soon');
    expect(later.results[1]?.timing.state).toBe('closed_this_cycle');
  });
});

describe('ranking (ENG-6, §1.7)', () => {
  test('timing, then status, then ID, hand-worked from §7.2', () => {
    const result = evaluateOpportunities(ashaProfile(), fixturePack(), DEMO_NOW);
    expect(result.shown).toEqual(ids('anogklbmcidh'));
    expect(result.see_all).toEqual(ids('efj'));
    expect(result.hidden).toEqual([]);
  });

  test('among prepare-now items, opens-later goes before closed-this-cycle at equal status and fit', () => {
    const pack = fixturePack();
    const pass = (id: string) => condition(id, 'f_education_stage', 'choice', 'eq', 'class_10', 'cannot_change');
    pack.opportunities = [
      opportunity('z', [pass('z1')], [timing('z', 'last_cycle', day(-300))]),
      opportunity('y', [pass('y1')], [timing('y', 'announced_window', day(5), day(9))]),
    ];
    expect(evaluateOpportunities(ashaProfile(), pack, DEMO_NOW).shown).toEqual(ids('yz'));
  });
});

describe('[row 31] interest cards reorder matches but never change a status (INT-4)', () => {
  const withCards = { ...ashaProfile(), interest_cards: ['opt_card_wiring', 'opt_card_farming'] };

  test('a matching card lifts an opportunity within its timing and status band', () => {
    const result = evaluateOpportunities(withCards, packWithCards(), DEMO_NOW);
    expect(result.shown.slice(0, 2)).toEqual(ids('na'));
    expect(result.see_all).toEqual(ids('jef'));
    expect(result.results.find((r) => r.opportunity_id === 'opp_fixture_n')?.interest_fit).toBe(1);
  });

  test('statuses, gaps and timing are identical with and without cards', () => {
    const strip = (profile = ashaProfile()) =>
      evaluateOpportunities(profile, packWithCards(), DEMO_NOW).results.map((r) => ({ ...r, interest_fit: 0 }));
    expect(strip(withCards)).toEqual(strip());
  });

  test('an unknown card ID scores nothing', () => {
    const result = evaluateOpportunities({ ...ashaProfile(), interest_cards: ['opt_card_gone'] }, packWithCards(), DEMO_NOW);
    expect(result.results.every((r) => r.interest_fit === 0)).toBe(true);
  });
});

describe('[row 31] interest cards also match the opportunity type (ADR-0031)', () => {
  const typeCard = (tags: string[]): PackQuestion => ({
    question_id: 'q_interest',
    field_id: 'f_interest',
    value_type: 'multi_enum',
    tier: 2,
    sensitive_class: 'none',
    priority: 1,
    options: [{ option_id: 'opt_card_money', value: 'money', interest_tags: tags }],
  });
  const packWithTypes = (tags: string[]): DataPack => {
    const pack = fixturePack();
    pack.questions = [...pack.questions, typeCard(tags)];
    for (const opp of pack.opportunities) {
      if (opp.opportunity_id === 'opp_fixture_n') opp.type = 'scholarship';
      if (opp.opportunity_id === 'opp_fixture_a') opp.type = 'entrance_exam';
    }
    return pack;
  };
  const profile = { ...ashaProfile(), interest_cards: ['opt_card_money'] };
  const fit = (tags: string[], letter: string) =>
    evaluateOpportunities(profile, packWithTypes(tags), DEMO_NOW).results.find(
      (r) => r.opportunity_id === `opp_fixture_${letter}`,
    )?.interest_fit;

  test('a card tagged with a type counts for opportunities of that type only', () => {
    expect(fit(['scholarship'], 'n')).toBe(1);
    expect(fit(['scholarship'], 'a')).toBe(0);
  });

  test('a card tagged scholarship lifts a scholarship above an otherwise equal exam', () => {
    const result = evaluateOpportunities(profile, packWithTypes(['scholarship']), DEMO_NOW);
    expect(result.shown.indexOf('opp_fixture_n')).toBeLessThan(result.shown.indexOf('opp_fixture_a'));
  });

  test('a card matching both a trade tag and the type counts once', () => {
    const pack = packWithTypes(['scholarship', 'FIXTURE Electrician']);
    pack.opportunities.find((o) => o.opportunity_id === 'opp_fixture_n')!.trade_tags = ['FIXTURE Electrician'];
    const row = evaluateOpportunities(profile, pack, DEMO_NOW).results.find((r) => r.opportunity_id === 'opp_fixture_n');
    expect(row?.interest_fit).toBe(1);
  });

  test('the card never changes any status or visibility', () => {
    const pick = (p: typeof profile) =>
      evaluateOpportunities(p, packWithTypes(['scholarship']), DEMO_NOW).results.map((r) => ({
        ...r,
        interest_fit: 0,
      }));
    expect(pick(profile)).toEqual(pick({ ...profile, interest_cards: [] }));
  });
});

describe('[row 37] a student who cannot move sees nothing that needs relocation (ENG-6)', () => {
  const stay = () => {
    const profile = ashaProfile();
    profile.answers.f_can_relocate = answered(false);
    return profile;
  };

  test('it is hidden everywhere and left out of the counts', () => {
    const result = evaluateOpportunities(stay(), fixturePack(), DEMO_NOW);
    const m = 'opp_fixture_m';
    expect(result.shown).not.toContain(m);
    expect(result.see_all).not.toContain(m);
    expect(result.hidden).toEqual([m]);
    expect(result.counts.eligible).toBe(4);
    expect(result.results.find((r) => r.opportunity_id === m)?.visible).toBe(false);
  });

  test('a not-eligible opportunity needing relocation is hidden from "See all" too', () => {
    const pack = fixturePack();
    pack.opportunities = pack.opportunities.map((o) =>
      o.opportunity_id === 'opp_fixture_j' ? { ...o, needs_relocation: true } : o,
    );
    const result = evaluateOpportunities(stay(), pack, DEMO_NOW);
    expect(result.see_all).toEqual(ids('ef'));
    expect(result.counts.not_eligible).toBe(2);
  });

  test.each([
    ['yes', answered(true)],
    ['unknown', { state: 'unknown' as const }],
    ['unanswered', undefined],
  ])('it stays visible when the answer is %s', (_name, answer) => {
    const profile = ashaProfile();
    profile.answers.f_can_relocate = answer;
    expect(evaluateOpportunities(profile, fixturePack(), DEMO_NOW).shown).toContain('opp_fixture_m');
  });

  test.each(['no', 'yes'])('the raw sheet value %j is refused, not guessed at (ADR-0020)', (raw) => {
    const pack = fixturePack();
    pack.opportunities = pack.opportunities.map((o) =>
      o.opportunity_id === 'opp_fixture_m' ? { ...o, needs_relocation: raw as unknown as boolean } : o,
    );
    expect(() => evaluateOpportunities(stay(), pack, DEMO_NOW)).toThrow(TypeError);
  });

  test('a raw pipe-separated trade list is refused (ADR-0020)', () => {
    const pack = fixturePack();
    pack.opportunities = pack.opportunities.map((o) =>
      o.opportunity_id === 'opp_fixture_m' ? { ...o, trade_tags: 'a|b' as unknown as string[] } : o,
    );
    expect(() => evaluateOpportunities(stay(), pack, DEMO_NOW)).toThrow(TypeError);
  });
});

describe('prepare now (TIM-3, §1.6.2)', () => {
  const resultFor = (pack: DataPack, id: string, profile = ashaProfile()) =>
    evaluateOpportunities(profile, pack, DEMO_NOW).results.find((r) => r.opportunity_id === id);

  test('near and not open: gaps first, then prepare steps in order, without apply steps', () => {
    const prepare = resultFor(fixturePack(), 'opp_fixture_d')?.prepare_now;
    expect(prepare?.shown).toBe(true);
    expect(prepare?.items.map((item) => (item.kind === 'step' ? item.text_key : item.kind))).toEqual([
      'gap',
      'step.step_fixture_d1.text',
      'step.step_fixture_d2.text',
    ]);
  });

  test('eligible and closed is shown; open, need-info and not-eligible are not', () => {
    const pack = fixturePack();
    expect(resultFor(pack, 'opp_fixture_i')?.prepare_now).toEqual({ shown: true, items: [] });
    for (const id of ['opp_fixture_a', 'opp_fixture_h', 'opp_fixture_e']) {
      expect(resultFor(pack, id)?.prepare_now, id).toEqual({ shown: false, items: [] });
    }
  });

  test('lists required documents not held, once each, and skips optional or held ones', () => {
    const pack = fixturePack();
    pack.opportunities = [
      opportunity(
        'p',
        [condition('p1', 'doc_fixture_gap', 'document', 'has_document', null, 'document')],
        [timing('p', 'announced_window', day(5), day(9))],
        {
          documents: [
            { document_id: 'doc_fixture_gap', required: true },
            { document_id: 'doc_fixture_needed', required: true },
            { document_id: 'doc_fixture_held', required: true },
            { document_id: 'doc_fixture_optional', required: false },
          ],
        },
      ),
    ];
    const profile = ashaProfile();
    profile.answers.doc_fixture_gap = answered(false);
    profile.answers.doc_fixture_held = answered(true);
    expect(resultFor(pack, 'opp_fixture_p', profile)?.prepare_now.items).toEqual([
      expect.objectContaining({ kind: 'gap', document_id: 'doc_fixture_gap' }),
      {
        kind: 'document',
        document_id: 'doc_fixture_needed',
        name_key: 'doc.doc_fixture_needed.name',
        where_key: 'doc.doc_fixture_needed.where',
      },
    ]);
  });
});
