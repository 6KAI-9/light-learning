// DISC-2 (row 54): region, stream and the other filters combine with AND and never change a status; text search works offline in
// the current language; results update fast; no GPS or location lookup is ever made. The < 200 ms figure is for the test phone
// and is Kaustav's human check; this file measures it inside the page under the harness's 4x CPU slowdown, which is stricter
// than a mid-range phone, and fails above 200 ms.
//
// World and hand-working: see support/discover.ts (FILTER_SETS). Student Ira sees nine opportunities; the filters below are
// applied to those nine. Every expected set is worked by hand from the fixture opportunities' flags, streams and windows.
import type { Page } from '@playwright/test';
import { expect, networkOff, test } from './support/harness';
import { PIN_A, createProfile } from './support/flow';
import {
  answerInterviewFor,
  FILTER_NAMES,
  FILTER_SETS,
  GIRL_SHOWN,
  GIRL_STATUS,
  activeFilters,
  clearAll,
  clearEveryFilter,
  districtSelect,
  itemsOf,
  measureListUpdate,
  openFilters,
  removeChip,
  searchBox,
  setToggle,
  setUpDiscovery,
  shownLetters,
  shownStatuses,
  sorted,
  stateSelect,
  streamSelect,
  chooseLanguageAndDistrictTwo,
} from './support/discover';

const en = itemsOf('en');
const text = (key: string): string => {
  const item = en.get(key);
  if (!item) throw new Error(`the fixture pack has no item ${key}`);
  return item.text;
};
const NO_RESULTS = text('ui.disc_no_results');
const MAX_UPDATE_MS = 200;

const ira = (page: Page) => setUpDiscovery(page, (p, name, pin) => createProfile(p, name, pin), 'per_fixture_two_ira', 'Ira', PIN_A);

/** Every card on screen still has the status the hand-worked table gives it: a filter hides cards, it never re-judges them. */
async function expectStatusesUnchanged(page: Page, where: string): Promise<void> {
  for (const [letter, status] of Object.entries(await shownStatuses(page))) expect(status, `${letter}, ${where}`).toBe(GIRL_STATUS[letter]);
}

async function noGps(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __geo: string[] };
    w.__geo = [];
    const geo = navigator.geolocation;
    for (const name of ['getCurrentPosition', 'watchPosition'] as const) {
      Object.defineProperty(geo, name, { value: () => void w.__geo.push(name), configurable: true });
    }
  });
}

test('[row 54] with no filter on, the whole list shows and no chip is active', async ({ page, pageErrors }) => {
  await ira(page);
  expect(sorted(await shownLetters(page))).toEqual(sorted(GIRL_SHOWN));
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('[row 54] each "other" filter shows exactly its hand-worked set, makes a removable chip, and changes no status', async ({ page }) => {
  await ira(page);
  const cases: [RegExp, string, readonly string[]][] = [
    [FILTER_NAMES.closing14, text('ui.disc_closing_14'), FILTER_SETS.closing14],
    [FILTER_NAMES.prepareNow, text('ui.disc_prepare_now'), FILTER_SETS.prepareNow],
    [FILTER_NAMES.girlsOnly, text('ui.disc_girls_only'), FILTER_SETS.girlsOnly],
    [FILTER_NAMES.pwd, text('ui.disc_pwd'), FILTER_SETS.pwd],
    [FILTER_NAMES.noExam, text('ui.disc_no_exam'), FILTER_SETS.noExam],
  ];
  for (const [name, chip, expected] of cases) {
    await setToggle(page, name, true);
    expect(sorted(await shownLetters(page)), chip).toEqual(sorted(expected));
    await expect(activeFilters(page).getByRole('listitem'), `${chip} chip`).toHaveCount(1);
    await expectStatusesUnchanged(page, chip);
    await removeChip(page, chip).click();
    await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
    expect(sorted(await shownLetters(page)), `${chip} removed`).toEqual(sorted(GIRL_SHOWN));
  }
});

test('[row 54] "Open now" shows the opportunities that are open and leaves out the ones that are not open yet', async ({ page }) => {
  await ira(page);
  await setToggle(page, FILTER_NAMES.openNow, true);
  const shown = await shownLetters(page);
  for (const letter of FILTER_SETS.openNowIn) expect(shown, `${letter} is open now`).toContain(letter);
  for (const letter of FILTER_SETS.openNowOut) expect(shown, `${letter} opens later`).not.toContain(letter);
  await expectStatusesUnchanged(page, 'Open now');
});

test('[row 54] the stream filter keeps "any stream" opportunities and the chosen stream, and drops the others', async ({ page }) => {
  await ira(page);
  await openFilters(page);
  const wanted: [string, readonly string[]][] = [
    [text('ui.stream_science'), FILTER_SETS.science],
    [text('ui.stream_technical'), FILTER_SETS.technical],
    [text('ui.stream_commerce'), FILTER_SETS.commerce],
    [text('ui.stream_any'), GIRL_SHOWN],
  ];
  for (const [stream, expected] of wanted) {
    await streamSelect(page).selectOption({ label: stream });
    expect(sorted(await shownLetters(page)), stream).toEqual(sorted(expected));
    await expectStatusesUnchanged(page, stream);
  }
});

test('[row 54] filters combine with AND, "Clear all" empties them, and an empty result says so', async ({ page }) => {
  await ira(page);
  await setToggle(page, FILTER_NAMES.girlsOnly, true);
  await setToggle(page, FILTER_NAMES.openNow, true);
  expect(await shownLetters(page), 'Girls only AND Open now').toEqual(['two_c']);
  await setToggle(page, FILTER_NAMES.openNow, false);
  await setToggle(page, FILTER_NAMES.closing14, true);
  expect(await shownLetters(page), 'Girls only AND Closing in 14 days: nothing is both').toEqual([]);
  await expect(page.getByText(NO_RESULTS)).toBeVisible();
  await clearAll(page).click();
  await expect(activeFilters(page).getByRole('listitem')).toHaveCount(0);
  expect(sorted(await shownLetters(page))).toEqual(sorted(GIRL_SHOWN));

  await setToggle(page, FILTER_NAMES.pwd, true);
  await setToggle(page, FILTER_NAMES.prepareNow, true);
  expect(await shownLetters(page), 'PwD AND Prepare now').toEqual(['two_e']);
  await clearEveryFilter(page);

  await openFilters(page);
  await streamSelect(page).selectOption({ label: text('ui.stream_science') });
  await setToggle(page, FILTER_NAMES.noExam, true);
  expect(sorted(await shownLetters(page)), 'Science AND No exam needed').toEqual(sorted(['two_a', 'two_c', 'two_d', 'two_e', 'two_h', 'two_j']));
  await expect(activeFilters(page).getByRole('listitem'), 'one chip per active filter').toHaveCount(2);
  await expectStatusesUnchanged(page, 'a combination');
});

test('[row 54] the region filter keeps national opportunities and drops the other region\'s, with no GPS or location lookup', async ({ page }) => {
  await noGps(page);
  await ira(page);
  await openFilters(page);
  // The student's own region is the starting point: state two, district two.
  await expect(stateSelect(page)).toHaveValue(/fixture_state_two/);
  await expect(districtSelect(page)).toHaveValue(/fixture_district_two/);
  await stateSelect(page).selectOption({ label: text('state.fixture_state.name') });
  await districtSelect(page).selectOption({ label: text('district.fixture_district_one.name') });
  expect(await shownLetters(page), 'another region: only the national opportunity stays').toEqual([...FILTER_SETS.otherRegion]);
  await expectStatusesUnchanged(page, 'another region');
  await stateSelect(page).selectOption({ label: text('state.fixture_state_two.name') });
  await districtSelect(page).selectOption({ label: text('district.fixture_district_two.name') });
  expect(sorted(await shownLetters(page)), 'back to the own region').toEqual(sorted(GIRL_SHOWN));
  const geoCalls = await page.evaluate(() => (window as unknown as { __geo: string[] }).__geo);
  expect(geoCalls, 'the app never asked the browser for a location').toEqual([]);
});

test.describe('search', () => {
  test('[row 54] text search matches names and explanations, combines with a filter, and works offline', async ({ context, page }) => {
    await ira(page);
    await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
    await networkOff(context, page);
    const search = searchBox(page);
    await search.fill('girls');
    expect(await shownLetters(page), 'a name').toEqual(['two_c']);
    await search.fill('GIRLS');
    expect(await shownLetters(page), 'case does not matter').toEqual(['two_c']);
    await search.fill('diploma');
    expect(await shownLetters(page), 'the explanation of G says "diploma", and no name does').toEqual(['two_g']);
    await search.fill('apprenticeship');
    expect(sorted(await shownLetters(page)), 'two names').toEqual(['two_h', 'two_j']);
    await setToggle(page, FILTER_NAMES.closing14, true);
    expect(await shownLetters(page), 'search AND filter').toEqual(['two_h']);
    await expectStatusesUnchanged(page, 'search and a filter');
    await clearEveryFilter(page);
    await search.fill('zzzz');
    expect(await shownLetters(page)).toEqual([]);
    await expect(page.getByText(NO_RESULTS)).toBeVisible();
    await search.fill('');
    expect(sorted(await shownLetters(page)), 'an empty search shows everything').toEqual(sorted(GIRL_SHOWN));
  });

  test('[row 54] results update in under 200 ms, for typing in the search box and for a filter, offline', async ({ context, page }) => {
    await ira(page);
    await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
    await networkOff(context, page);
    await openFilters(page);
    const typing = await measureListUpdate(page, () => searchBox(page).fill('diploma'));
    await searchBox(page).fill('');
    const toggling = await measureListUpdate(page, () => toggleGirls(page));
    test.info().annotations.push({ type: 'update-ms', description: `search ${typing.toFixed(0)} ms, filter ${toggling.toFixed(0)} ms, 4x CPU slowdown` });
    expect(typing, 'search update (ms)').toBeLessThan(MAX_UPDATE_MS);
    expect(toggling, 'filter update (ms)').toBeLessThan(MAX_UPDATE_MS);
  });

  test('[row 54] search runs over the current language: the Hindi pack\'s marker word finds nothing in the English pack', async ({ page }) => {
    // The fixture Hindi pack writes every sentence as "FIXTURE हिन्दी पाठ: <english>". The marker word is Hindi-only.
    await ira(page);
    await searchBox(page).fill('पाठ');
    expect(await shownLetters(page), 'the English pack has no Hindi marker').toEqual([]);
  });
});

test('[row 54] in Hindi, the same search finds every opportunity by the Hindi marker, and an English word still narrows it', async ({ page }) => {
  await chooseLanguageAndDistrictTwo(page, 'hi');
  await createProfile(page, 'Ira', PIN_A);
  await answerInterviewFor(page, 'per_fixture_two_ira');
  await searchBox(page).fill('पाठ');
  expect(sorted(await shownLetters(page)), 'every Hindi sentence carries the marker').toEqual(sorted(GIRL_SHOWN));
  await searchBox(page).fill('diploma');
  expect(await shownLetters(page)).toEqual(['two_g']);
});

async function toggleGirls(page: Page): Promise<void> {
  const box = page.getByRole('checkbox', { name: FILTER_NAMES.girlsOnly }).or(page.getByRole('switch', { name: FILTER_NAMES.girlsOnly })).first();
  await box.check();
}
