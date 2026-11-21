// The visible text lines of a page, for the row 26 rule "every visible line of a language page is a pack item".
// ADR-0043 (lead, Sun 21 Nov) exempts exactly two things on the sign-up details screen, and nothing else:
//   - the Intl month names inside the "Birth month" select, in the student's language (what Intl.DateTimeFormat gives for the
//     page's own language and the option's month number), and
//   - the four-digit years inside the "Birth year" select.
// The labels of those selects are still pack items and still counted. An option with any other text is still counted.
import type { Page } from '@playwright/test';

export async function visibleLines(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map((line) => line.trim()).filter(Boolean);
    const language = document.documentElement.lang || undefined;
    const monthName = (value: string): string => {
      try {
        return new Intl.DateTimeFormat(language, { month: 'long', timeZone: 'UTC' }).format(new Date(`2026-${value}-01T00:00:00Z`));
      } catch {
        return '';
      }
    };
    const exempt: string[] = [];
    for (const select of Array.from(document.querySelectorAll('select'))) {
      const label = (select.labels?.[0]?.textContent ?? '') + (select.getAttribute('aria-label') ?? '');
      const options = Array.from(select.options).filter((option) => option.value !== '');
      if (/birth.?month/i.test(label)) {
        for (const option of options) if (/^(0[1-9]|1[0-2])$/.test(option.value) && option.text.trim() === monthName(option.value)) exempt.push(option.text.trim());
      } else if (/birth.?year/i.test(label)) {
        for (const option of options) if (/^\d{4}$/.test(option.text.trim())) exempt.push(option.text.trim());
      }
    }
    return lines.filter((line) => {
      const at = exempt.indexOf(line);
      if (at === -1) return true;
      exempt.splice(at, 1);
      return false;
    });
  });
}
