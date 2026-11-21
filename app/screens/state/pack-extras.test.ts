// Rows 57 and 58, unit halves: which links show for which state, and how the FAQ is grouped. The expected lists are written out
// by hand from the second fixture district (ten links, eight national then two for fixture_state_two; 17 questions in seven groups).
import { describe, expect, test } from 'vitest';
import { groupFaq, visibleLinks, type PackFaqRow, type PackLinkRow } from './pack-extras';

const link = (id: string, order: number, scope: string, state: string | null = null): PackLinkRow => ({
  link_id: id,
  url: `https://example.invalid/${id}`,
  geographic_scope: scope,
  state,
  sort_order: order,
  name_key: `link.${id}.name`,
  description_key: `link.${id}.description`,
});
const faq = (id: string, group: string, order: number): PackFaqRow => ({ faq_id: id, group, sort_order: order, question_key: `faq.${id}.question`, answer_key: `faq.${id}.answer` });

describe('[row 57] useful links', () => {
  const links = [link('portal', 9, 'state', 'state_two'), link('a', 1, 'national'), link('csc', 8, 'national'), link('certs', 10, 'state', 'state_two')];

  test('[row 57] a region in the links\' state sees national and state links, in sort order', () => {
    expect(visibleLinks(links, 'state_two').map((item) => item.link_id)).toEqual(['a', 'csc', 'portal', 'certs']);
  });

  test('[row 57] a region in another state sees only the national links', () => {
    expect(visibleLinks(links, 'state_one').map((item) => item.link_id)).toEqual(['a', 'csc']);
  });

  test('[row 57] a pack that does not say its state shows no state link', () => {
    expect(visibleLinks(links, undefined).map((item) => item.link_id)).toEqual(['a', 'csc']);
  });
});

describe('[row 58] FAQ groups', () => {
  test('[row 58] questions sit under the seven headings in the fixed order, each in sort order, and empty groups are left out', () => {
    const rows = [faq('f', 'accessibility', 16), faq('b', 'privacy_safety', 4), faq('a', 'getting_started', 2), faq('c', 'getting_started', 1), faq('d', 'for_teachers', 12)];
    expect(groupFaq(rows).map((entry) => [entry.group, entry.rows.map((row) => row.faq_id)])).toEqual([
      ['getting_started', ['c', 'a']],
      ['privacy_safety', ['b']],
      ['for_teachers', ['d']],
      ['accessibility', ['f']],
    ]);
  });

  test('[row 58] a group the app does not know still shows, after the known ones', () => {
    expect(groupFaq([faq('x', 'new_group', 1), faq('y', 'documents', 2)]).map((entry) => entry.group)).toEqual(['documents', 'new_group']);
  });

  test('[row 58] no questions gives no groups', () => {
    expect(groupFaq([])).toEqual([]);
  });
});
