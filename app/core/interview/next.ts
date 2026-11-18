// nextInterviewStep (CONTRACTS §1.8, INT-2, INT-3, INT-6).
import { istDate } from '../clock';
import { evaluateOpportunities } from '../engine/evaluate';
import type { DataPack, Instant, InterviewStep, PackQuestion, ProfileInput } from '../types';
import { buildModel, canChangeResult } from './change';
import { dependencyMet, optionValue } from './domain';

const ACK_FIELD = 'f_why_we_ask_ack';
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function questionStep(question: PackQuestion): InterviewStep {
  const options = [...question.options].sort((a, b) => (a.option_order ?? 0) - (b.option_order ?? 0));
  return {
    type: 'question',
    question_id: question.question_id,
    field_id: question.field_id,
    tier: question.tier,
    prompt_key: `prompt.${question.question_id}`,
    options: options.map((option) => ({
      option_id: option.option_id,
      label_key: `option.${option.option_id}`,
      picture_id: option.picture_id ?? null,
      value: optionValue(question, option),
    })),
    show_dont_know: true,
    show_prefer_not_to_say: question.sensitive_class !== 'none',
  };
}

export function nextInterviewStep(profile: ProfileInput, pack: DataPack, now: Instant): InterviewStep {
  const today = istDate(now);
  const { answers } = profile;
  const byField = new Map(pack.questions.map((question) => [question.field_id, question]));
  const models = pack.opportunities.map((opportunity) => buildModel(opportunity, byField, answers, today));

  const best = (tier: number): PackQuestion | undefined => {
    const scored = pack.questions
      .filter((q) => q.tier === tier && answers[q.field_id] === undefined && dependencyMet(q, answers))
      .map((question) => ({
        question,
        score: models.filter((model) => canChangeResult(model, question.field_id)).length,
      }))
      .filter(({ score }) => score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.question.priority - b.question.priority ||
          compare(a.question.question_id, b.question.question_id),
      );
    return scored[0]?.question;
  };

  const tierOne = best(1);
  if (tierOne) return questionStep(tierOne);

  const interest = pack.questions.find((question) => question.tier === 2);
  if (interest && !profile.interest_step_done) return { type: 'interest_cards', question_id: interest.question_id };

  const sensitive = best(3);
  if (!sensitive) return { type: 'done' };
  const ack = answers[ACK_FIELD];
  if (ack?.state !== 'answered' || ack.value !== true) {
    return { type: 'why_we_ask', counts: evaluateOpportunities(profile, pack, now).counts };
  }
  return questionStep(sensitive);
}
