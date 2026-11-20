import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, type AskResponse, type DataPack } from '../../core';
import { AskUnavailable, type AskRequest, type AskTransport } from '../../providers/ask';
import { cleanQuestion, micVisible, runAsk } from './ask';

const dir = 'tests/fixtures/packs/fixture_district_one-v1';
const read = <T>(file: string): T => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as T;
const pack = {
  manifest: read('manifest.json'),
  opportunities: read<{ opportunities: DataPack['opportunities'] }>('opportunities.json').opportunities,
  questions: read<{ questions: DataPack['questions'] }>('questions.json').questions,
} as DataPack;
type Input = Parameters<typeof evaluateOpportunities>[0];
const asha = read<{ personas: (Input & { persona_id: string })[] }>('personas.json').personas.find((p) => p.persona_id === 'per_fixture_asha')!;
const evaluation = evaluateOpportunities(asha, pack, '2026-11-23T11:00:00+05:30');
const near = evaluation.results.find((r) => r.status === 'near')!;
const fake = (reply: AskResponse | Error): AskTransport & { sent: AskRequest[] } => ({
  sent: [],
  async status() {
    return true;
  },
  async ask(request) {
    this.sent.push(request);
    if (reply instanceof Error) throw reply;
    return reply;
  },
});

describe('runAsk (AI-2)', () => {
  test('[row 22] a grounded answer that agrees with the engine is shown with its citations', async () => {
    const t = fake({ outcome: 'answered', language: 'en', answer_text: 'Maybe.', citations: [{ opportunity_id: near.opportunity_id, eligibility_claim: 'no_claim', timing_claim: 'no_claim' }] });
    const shown = await runAsk(t, 'Can I apply?', near.opportunity_id, evaluation);
    expect(shown).toMatchObject({ show: 'answer', answer_text: 'Maybe.' });
  });
  test('[row 22] a claim the engine contradicts is not shown: the engine result is', async () => {
    const t = fake({ outcome: 'answered', language: 'en', answer_text: 'Yes you can apply.', citations: [{ opportunity_id: near.opportunity_id, eligibility_claim: 'says_can_apply', timing_claim: 'no_claim' }] });
    const shown = await runAsk(t, 'Can I apply?', null, evaluation);
    expect(shown).toMatchObject({ show: 'engine_result', sentence_key: 'ask.engine_wins' });
  });
  test('[row 22] an invented opportunity is dropped, which leaves the saved answer', async () => {
    const t = fake({ outcome: 'answered', answer_text: 'x', citations: [{ opportunity_id: 'opp_invented', eligibility_claim: 'no_claim', timing_claim: 'no_claim' }] });
    expect(await runAsk(t, 'q', null, evaluation)).toMatchObject({ show: 'saved_answer' });
  });
  test('[row 23] a timeout, no grounded answer, a 503 or a network error all show the saved answer', async () => {
    for (const reply of [{ outcome: 'timeout' } as AskResponse, { outcome: 'no_grounded_answer' } as AskResponse, new AskUnavailable('503'), new Error('x')]) {
      expect(await runAsk(fake(reply), 'q', null, evaluation)).toMatchObject({ show: 'saved_answer', sentence_key: 'ask.saved_answer' });
    }
  });
  test('[row 22] only the question and at most one opportunity ID are handed to the transport', async () => {
    const t = fake({ outcome: 'no_grounded_answer' });
    await runAsk(t, '  What   is this? ', 'opp_a', evaluation);
    await runAsk(t, 'No context', null, evaluation);
    expect(t.sent).toEqual([{ question: 'What is this?', opportunity_id: 'opp_a' }, { question: 'No context' }]);
  });
  test('[row 22] an empty question sends nothing; a long one is cut to 500', async () => {
    const t = fake({ outcome: 'no_grounded_answer' });
    expect(await runAsk(t, '   ', null, evaluation)).toBeNull();
    expect(t.sent).toEqual([]);
    expect(cleanQuestion('a'.repeat(900))).toHaveLength(500);
  });
});

describe('microphone rule (VIN-1)', () => {
  test('[row 24] shown only online, when supported, and not for a sensitive context', () => {
    expect(micVisible(true, true, false)).toBe(true);
    expect(micVisible(false, true, false)).toBe(false);
    expect(micVisible(true, false, false)).toBe(false);
    expect(micVisible(true, true, true)).toBe(false);
  });
});
