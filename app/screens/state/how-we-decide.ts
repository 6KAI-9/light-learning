// The example rule on the "How we decide" page (NAV-4, row 65): the first condition, in pack order, that carries an official quote.
// The quote and link are the pack's own; nothing here writes or translates a rule (ENG-5). The pick does not depend on the student.
import type { LoadedPack } from './content';

export interface ExampleRule {
  opportunity_id: string;
  name_key: string;
  condition_id: string;
  quote: string;
  quote_language: string | undefined;
  url: string;
  date_checked: string | undefined;
}

export function pickExampleRule(pack: Pick<LoadedPack, 'opportunities'> | null): ExampleRule | null {
  for (const opportunity of pack?.opportunities ?? []) {
    for (const condition of opportunity.conditions) {
      const source = condition.source;
      if (source && source.quote.trim() !== '' && source.url.trim() !== '') {
        return {
          opportunity_id: opportunity.opportunity_id,
          name_key: opportunity.name_key,
          condition_id: condition.condition_id,
          quote: source.quote,
          quote_language: source.quote_language,
          url: source.url,
          date_checked: source.date_checked,
        };
      }
    }
  }
  return null;
}
