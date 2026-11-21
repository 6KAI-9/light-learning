// NAV-2 (row 57), e2e half: the Useful Links page lists every link of the pack, in order, each with its name, its one-line description
// in the current language, the words "Opens online" and a real https link; links for one state (the fixture's stand-ins for
// "MeeSeva and the AP portals") show only for a region in that state. The data half (every link HTTPS, on the official-domain
// allowlist, with a date checked and en/hi text) is core-tools' tests/data/pack; tests/acceptance/fixture-pack-cd.test.ts
// checks the fixture's side. Fixture links are on https://fixture.invalid/, which the build allows only for fixture packs.
//
// World: the second district is in fixture_state_two, so its pack's two state links show; the first district is in fixture_state,
// so only the eight national links show. Which links show, in what order, is worked by hand from tests/fixtures/src/portal.mjs.
// Route /links, reached from the footer link "Useful links". Each link is an <a> inside a list item that also holds the description
// and the text "Opens online"; the accessible name of the <a> is the link's name.
import type { Page } from '@playwright/test';
import { expect, networkOff, test } from './support/harness';
import { DISTRICT, chooseLanguageAndRegion } from './support/flow';
import { type PackLink, PACK_TWO, chooseLanguageAndDistrictTwo, itemsOf, linksOf } from './support/discover';

const NATIONAL = ['digilocker', 'scholarship_portal', 'swayam', 'nptel', 'skill_hub', 'apprenticeship', 'udid_portal', 'csc'].map((id) => `link_fixture_${id}`);
const STATE_TWO_ONLY = ['link_fixture_state_portal', 'link_fixture_state_certificates'];
const FIXTURE_HOST = 'https://fixture.invalid/';
const OFFICIAL_SUFFIXES = ['gov.in', 'nic.in', 'ac.in'];
const isOfficial = (url: string): boolean => {
  const { protocol, hostname } = new URL(url);
  return protocol === 'https:' && (url.startsWith(FIXTURE_HOST) || OFFICIAL_SUFFIXES.some((s) => hostname === s || hostname.endsWith(`.${s}`)));
};

const en = itemsOf('en');
const hi = itemsOf('hi');

async function openLinks(page: Page): Promise<void> {
  await page.getByRole('contentinfo').getByRole('link', { name: new RegExp(`^${en.get('ui.footer_useful_links')?.text}$`, 'i') }).click();
  await expect(page.getByRole('heading', { level: 1, name: en.get('ui.links_title')?.text })).toBeVisible();
}

const itemFor = (page: Page, link: PackLink, items: Map<string, { text: string }>) =>
  page.getByRole('listitem').filter({ has: page.getByRole('link', { name: items.get(link.name_key)?.text ?? '', exact: true }) });

test('[row 57] the pack of the second district lists all ten links, national and state, in sort order, each with its description and "Opens online"', async ({ page, pageErrors }) => {
  await chooseLanguageAndDistrictTwo(page);
  await openLinks(page);
  const links = linksOf(PACK_TWO);
  expect(links.map((l) => l.link_id)).toEqual([...NATIONAL, ...STATE_TWO_ONLY]);
  // The pack's language items arrive a moment after the page opens, so wait for the last name before reading the order.
  await expect(itemFor(page, links[links.length - 1]!, en)).toBeVisible();
  const shownNames = await page.getByRole('main').getByRole('link').evaluateAll((nodes) => nodes.map((n) => (n.textContent ?? '').trim()));
  expect(shownNames, 'the page lists the links in the pack\'s sort order').toEqual(links.map((l) => en.get(l.name_key)?.text ?? ''));
  for (const link of links) {
    const row = itemFor(page, link, en);
    await expect(row, link.link_id).toBeVisible();
    await expect(row).toContainText(en.get(link.description_key)?.text ?? '');
    await expect(row).toContainText(en.get('ui.links_opens_online')?.text ?? '');
    const anchor = row.getByRole('link', { name: en.get(link.name_key)?.text ?? '', exact: true });
    expect(await anchor.getAttribute('href'), `${link.link_id} points at its pack URL`).toBe(link.url);
    expect(isOfficial(link.url), `${link.link_id} is https on an official or fixture host`).toBe(true);
  }
  expect(pageErrors).toEqual([]);
});

test('[row 57] state links show only for a region in that state: the first district shows the national eight and none of the state two links', async ({ page }) => {
  await chooseLanguageAndRegion(page);
  await openLinks(page);
  const shown = await page.getByRole('main').getByRole('link').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href') ?? ''));
  expect(shown).toEqual(NATIONAL.map((id) => `https://fixture.invalid/links/${id.replace('link_fixture_', '')}`));
  for (const id of STATE_TWO_ONLY) {
    const name = en.get(`link.${id}.name`)?.text ?? '';
    await expect(page.getByRole('link', { name }), `${id} is for another state`).toHaveCount(0);
  }
  expect(DISTRICT).toBe('fixture_district_one');
});

test('[row 57] the descriptions and names are in the current language, Hindi included', async ({ page }) => {
  await chooseLanguageAndDistrictTwo(page, 'hi');
  await page.getByRole('contentinfo').getByRole('link', { name: new RegExp(`^${hi.get('ui.footer_useful_links')?.text}$`, 'i') }).click();
  for (const link of linksOf(PACK_TWO)) {
    const row = itemFor(page, link, hi);
    await expect(row, link.link_id).toBeVisible();
    await expect(row).toContainText(hi.get(link.description_key)?.text ?? '');
    await expect(row).toContainText(hi.get('ui.links_opens_online')?.text ?? '');
  }
});

test('[row 57] the page works with the network off: the links come from the pack on the phone', async ({ context, page }) => {
  await chooseLanguageAndDistrictTwo(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await page.reload();
  await openLinks(page);
  for (const link of linksOf(PACK_TWO)) await expect(itemFor(page, link, en), link.link_id).toBeVisible();
});
