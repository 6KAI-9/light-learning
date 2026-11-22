// Row 65, unit half: which rule the "How we decide" page shows as its example. The expected values are the quotes written below.
import { describe, expect, test } from 'vitest';
import { pickExampleRule } from './how-we-decide';
import type { LoadedPack } from './content';

const cond = (id: string, source?: { url: string; quote: string; quote_language?: string; date_checked: string }) => ({ condition_id: id, source });
const opp = (id: string, conditions: ReturnType<typeof cond>[]) => ({ opportunity_id: id, name_key: `opp.${id}.name`, conditions });
const pack = (opportunities: ReturnType<typeof opp>[]) => ({ opportunities }) as unknown as LoadedPack;

describe('[row 65] the example rule', () => {
  test('[row 65] is the first condition in pack order that has a quote, with the pack\'s own words and link', () => {
    const found = pickExampleRule(
      pack([
        opp('a', [cond('c0'), cond('c1', { url: 'https://example.invalid/rule', quote: 'Family income must not exceed Rs 2,50,000.', quote_language: 'en', date_checked: '2026-11-16' })]),
        opp('b', [cond('c2', { url: 'https://example.invalid/other', quote: 'Another sentence.', date_checked: '2026-11-16' })]),
      ]),
    );
    expect(found).toEqual({
      opportunity_id: 'a',
      name_key: 'opp.a.name',
      condition_id: 'c1',
      quote: 'Family income must not exceed Rs 2,50,000.',
      quote_language: 'en',
      url: 'https://example.invalid/rule',
      date_checked: '2026-11-16',
    });
  });

  test('[row 65] skips a source with a blank quote or link, and gives null when none has one', () => {
    const blank = pack([opp('a', [cond('c0', { url: 'https://example.invalid/x', quote: '  ', date_checked: '2026-11-16' }), cond('c1', { url: '', quote: 'Words.', date_checked: '2026-11-16' })])]);
    expect(pickExampleRule(blank)).toBeNull();
    expect(pickExampleRule(pack([]))).toBeNull();
    expect(pickExampleRule(null)).toBeNull();
  });

  test('[row 65] never changes the quote: it comes back exactly as stored, in its own language', () => {
    const quote = 'ఆదాయం రెండు లక్షల యాభై వేల రూపాయలకు మించరాదు.';
    expect(pickExampleRule(pack([opp('a', [cond('c1', { url: 'https://example.invalid/te', quote, quote_language: 'te', date_checked: '2026-11-16' })])]))?.quote).toBe(quote);
  });
});
