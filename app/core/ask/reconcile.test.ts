import { describe, expect, test } from 'vitest';
import { reconcileAskAnswer, type AskCitation, type AskResponse } from './reconcile';
import { DEMO_NOW } from '../clock';
import { evaluateOpportunities } from '../engine/evaluate';
import { ashaProfile, fixturePack } from '../testing/fixture-pack';

const evaluation = evaluateOpportunities(ashaProfile(), fixturePack(), DEMO_NOW);
const cite = (letter: string, eligibility_claim: AskCitation['eligibility_claim'], timing_claim: AskCitation['timing_claim']) => ({
  opportunity_id: `opp_fixture_${letter}`,
  eligibility_claim,
  timing_claim,
});
const answer = (...citations: AskCitation[]): AskResponse => ({
  outcome: 'answered',
  language: 'en',
  answer_text: 'FIXTURE answer.',
  citations,
});

describe('[row 22] if an Ask answer contradicts the engine, the engine wins (AI-2, §6.8)', () => {
  // From §7.2: a eligible/open, b near/closing, e not eligible/closed, g need info/open, d near/opens later.
  test.each<[string, string, AskCitation['eligibility_claim']]>([
    ['eligible', 'a', 'says_cannot_apply'],
    ['near', 'b', 'says_can_apply'],
    ['not eligible', 'e', 'says_can_apply'],
  ])('%s contradicted on eligibility', (_name, letter, claim) => {
    expect(reconcileAskAnswer(answer(cite(letter, claim, 'no_claim')), evaluation)).toMatchObject({
      show: 'engine_result',
      sentence_key: 'ask.engine_wins',
      contradictions: [{ opportunity_id: `opp_fixture_${letter}` }],
    });
  });

  test.each<[string, AskCitation['timing_claim']]>([
    ['a', 'says_closed'],
    ['b', 'says_closed'],
    ['c', 'says_closed'],
    ['d', 'says_open'],
    ['e', 'says_open'],
  ])('timing of %s contradicted by %s', (letter, claim) => {
    expect(reconcileAskAnswer(answer(cite(letter, 'no_claim', claim)), evaluation).show).toBe('engine_result');
  });

  test('the engine result is what the screen gets, and the answer text is withheld', () => {
    const shown = reconcileAskAnswer(answer(cite('b', 'says_can_apply', 'no_claim')), evaluation);
    expect(shown).toEqual({
      show: 'engine_result',
      sentence_key: 'ask.engine_wins',
      contradictions: [{ opportunity_id: 'opp_fixture_b', status: 'near', timing_state: 'closing_soon' }],
    });
    expect(JSON.stringify(shown)).not.toContain('FIXTURE answer');
  });

  test('one contradicting citation among several is enough', () => {
    const response = answer(cite('a', 'says_can_apply', 'says_open'), cite('e', 'says_can_apply', 'no_claim'));
    expect(reconcileAskAnswer(response, evaluation).show).toBe('engine_result');
  });

  test('an answer that agrees is shown with its citations', () => {
    const citations = [cite('a', 'says_can_apply', 'says_open'), cite('e', 'says_cannot_apply', 'says_closed')];
    expect(reconcileAskAnswer(answer(...citations), evaluation)).toEqual({
      show: 'answer',
      language: 'en',
      answer_text: 'FIXTURE answer.',
      citations,
    });
  });

  test('need-info has no contradicting eligibility claim', () => {
    const response = answer(cite('g', 'says_can_apply', 'no_claim'), cite('g', 'says_cannot_apply', 'no_claim'));
    expect(reconcileAskAnswer(response, evaluation).show).toBe('answer');
  });
});

describe('[row 22] an answer with nothing checkable falls back to the saved answer (AI-2)', () => {
  const saved = { show: 'saved_answer', sentence_key: 'ask.saved_answer' };

  test.each<AskResponse>([
    { outcome: 'no_grounded_answer' },
    { outcome: 'timeout' },
    { outcome: 'answered', language: 'en', answer_text: 'FIXTURE answer.', citations: [] },
    { outcome: 'answered', language: 'en', citations: [cite('a', 'no_claim', 'no_claim')] },
  ])('%j', (response) => {
    expect(reconcileAskAnswer(response, evaluation)).toEqual(saved);
  });

  test('an opportunity this phone does not know cannot be checked, so it is not shown', () => {
    const response = answer({ opportunity_id: 'opp_fixture_invented', eligibility_claim: 'no_claim', timing_claim: 'no_claim' });
    expect(reconcileAskAnswer(response, evaluation)).toEqual(saved);
  });

  test('an unknown citation is dropped when a real one remains', () => {
    const real = cite('a', 'no_claim', 'no_claim');
    const invented = { ...real, opportunity_id: 'opp_fixture_invented' };
    expect(reconcileAskAnswer(answer(invented, real), evaluation)).toMatchObject({ show: 'answer', citations: [real] });
  });
});
