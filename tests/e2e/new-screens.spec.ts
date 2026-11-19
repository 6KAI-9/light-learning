// End-to-end cover for the screens added after P2: class code (TCH-0), Ask (AI-2, VIN-1), demo mode
// (DEM-1), preflight (DEM-2). Tagged by PRD ID, not by matrix row: rows 17, 22, 24 and 27 need the
// server, the real pack or a real phone, so these tests prove only the phone's side of them and must
// not turn those rows green on their own.
// Where a test stands in for the server (Ask), it answers at the network edge only: the app's own
// request, reconcile and display code all run for real.
import type { BrowserContext, Page, Request } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { PIN_A, PIN_B, chooseLanguageAndRegion, createProfile, openMatch, setUpAsha, unlock } from './support/flow';

async function ready(context: BrowserContext, page: Page): Promise<void> {
  await setUpAsha(page);
  await waitForOfflineShell(page);
  await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
  await networkOff(context, page);
  await toHome(page);
}

/** Asha's matches screen is not the home screen; reload to the picker and unlock her. */
async function toHome(page: Page): Promise<void> {
  await page.goto('/');
  await unlock(page, 'Asha', PIN_A);
}

async function typeCode(page: Page, code: string): Promise<void> {
  for (const digit of code) await page.getByTestId(`class-key-${digit}`).click();
}

test.describe('class code (TCH-0)', () => {
  test('[TCH-0] two students on one phone join the same class by code, offline, and each keeps it', async ({ context, page }) => {
    await setUpAsha(page);
    await page.goto('/');
    await page.getByTestId('new-profile').click();
    await createProfile(page, 'Bala', PIN_B, 'avatar_tree');
    await waitForOfflineShell(page);
    await expect(page.getByTestId('ready-offline')).toBeVisible({ timeout: 30_000 });
    await networkOff(context, page);
    await page.goto('/');
    for (const [name, pin] of [
      ['Asha', PIN_A],
      ['Bala', PIN_B],
    ] as const) {
      await unlock(page, name, pin);
      await page.getByTestId('open-class').click();
      await typeCode(page, '482913');
      await expect(page.getByTestId('class-code-dots')).toHaveAttribute('data-length', '6');
      await page.getByTestId('class-submit').click();
      // The code is saved on the phone and shown on the next visit.
      await page.getByTestId('open-class').click();
      await expect(page.getByTestId('class-code-saved')).toHaveAttribute('data-code', '482913');
      await page.goto('/');
    }
  });

  test('[TCH-0] the join button waits for all six digits, and a digit can be erased', async ({ context, page }) => {
    await ready(context, page);
    await page.getByTestId('open-class').click();
    await expect(page.getByTestId('class-submit')).toBeDisabled();
    await typeCode(page, '12345');
    await expect(page.getByTestId('class-submit')).toBeDisabled();
    await page.getByTestId('class-erase').click();
    await expect(page.getByTestId('class-code-dots')).toHaveAttribute('data-length', '4');
    await typeCode(page, '56');
    await expect(page.getByTestId('class-submit')).toBeEnabled();
  });
});

test.describe('Ask (AI-2, VIN-1)', () => {
  test('[AI-2] offline there is no microphone, the privacy note shows, and the saved answer appears at once', async ({ context, page }) => {
    await ready(context, page);
    await page.getByTestId('open-ask').click();
    await expect(page.getByTestId('ask-privacy')).toBeVisible();
    await expect(page.getByTestId('ask-mic')).toHaveCount(0);
    await expect(page.getByTestId('ask-send')).toBeDisabled();
    await page.getByTestId('ask-question').fill('Can I get a scholarship?');
    const sent = Date.now();
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-answer')).toHaveAttribute('data-show', 'saved_answer', { timeout: 5000 });
    // Not the full 4 s wait: offline is known, not waited for. Allow for the slowed CPU.
    expect(Date.now() - sent).toBeLessThan(4500);
    await page.getByTestId('ask-saved-path').click();
    await expect(page.getByTestId('matches')).toBeVisible();
  });

  const answerOnline = async (context: BrowserContext, page: Page, reply: object | number): Promise<Request[]> => {
    const seen: Request[] = [];
    await context.route('**/v1/ask', async (route) => {
      seen.push(route.request());
      if (typeof reply === 'number') return route.fulfill({ status: reply, body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) });
    });
    return seen;
  };

  test('[AI-2] the request carries only the question and the opportunity being viewed, with no credentials', async ({ context, page }) => {
    const seen = await answerOnline(context, page, {
      outcome: 'answered',
      language: 'en',
      answer_text: 'Fixture answer.',
      citations: [{ opportunity_id: 'opp_fixture_a', eligibility_claim: 'says_can_apply', timing_claim: 'no_claim' }],
    });
    await setUpAsha(page);
    await openMatch(page, 'a');
    await page.getByTestId('ask-about').click();
    await page.getByTestId('ask-question').fill('What do I bring?');
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-answer')).toHaveAttribute('data-show', 'answer');
    await expect(page.getByTestId('ask-answer')).toContainText('Fixture answer.');
    await expect(page.getByTestId('ask-answer')).toContainText('FIXTURE Scholarship A');
    expect(seen).toHaveLength(1);
    const request = seen[0] as Request;
    expect(JSON.parse(request.postData() ?? '{}')).toEqual({ question: 'What do I bring?', opportunity_id: 'opp_fixture_a' });
    const headers = await request.allHeaders();
    expect(headers.authorization).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
  });

  test('[AI-2] a question asked on the general screen sends the question alone, and never the first name', async ({ context, page }) => {
    const seen = await answerOnline(context, page, { outcome: 'no_grounded_answer' });
    await setUpAsha(page);
    await toHome(page);
    await page.getByTestId('open-ask').click();
    await page.getByTestId('ask-question').fill('Which exam is next?');
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-answer')).toHaveAttribute('data-show', 'saved_answer');
    const body = seen[0]?.postData() ?? '';
    expect(JSON.parse(body)).toEqual({ question: 'Which exam is next?' });
    expect(body).not.toContain('Asha');
  });

  test('[AI-2] an answer that cites an opportunity not in the pack is dropped for the saved answer', async ({ context, page }) => {
    await answerOnline(context, page, {
      outcome: 'answered',
      language: 'en',
      answer_text: 'Invented.',
      citations: [{ opportunity_id: 'opp_not_in_the_pack', eligibility_claim: 'no_claim', timing_claim: 'no_claim' }],
    });
    await setUpAsha(page);
    await toHome(page);
    await page.getByTestId('open-ask').click();
    await page.getByTestId('ask-question').fill('Tell me about a scheme');
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-answer')).toHaveAttribute('data-show', 'saved_answer');
    await expect(page.getByTestId('ask-answer')).not.toContainText('Invented.');
  });

  test("[AI-2] when the answer contradicts the phone's result, the phone's result is shown and says so", async ({ context, page }) => {
    await answerOnline(context, page, {
      outcome: 'answered',
      language: 'en',
      answer_text: 'You cannot apply.',
      // Asha is eligible for A (hand-worked case), so "cannot apply" contradicts the engine.
      citations: [{ opportunity_id: 'opp_fixture_a', eligibility_claim: 'says_cannot_apply', timing_claim: 'no_claim' }],
    });
    await setUpAsha(page);
    await toHome(page);
    await page.getByTestId('open-ask').click();
    await page.getByTestId('ask-question').fill('Can I apply to A?');
    await page.getByTestId('ask-send').click();
    const answer = page.getByTestId('ask-answer');
    await expect(answer).toHaveAttribute('data-show', 'engine_result');
    await expect(answer).toContainText('Your result on this phone is the correct one.');
    await expect(answer).toContainText('FIXTURE Scholarship A');
    await expect(answer).toContainText('You can apply');
    await expect(answer).not.toContainText('You cannot apply.');
  });

  test('[AI-2] a server that has Ask switched off (503) gives the saved answer, not an error', async ({ context, page }) => {
    await answerOnline(context, page, 503);
    await setUpAsha(page);
    await toHome(page);
    await page.getByTestId('open-ask').click();
    await page.getByTestId('ask-question').fill('Hello');
    await page.getByTestId('ask-send').click();
    await expect(page.getByTestId('ask-answer')).toHaveAttribute('data-show', 'saved_answer');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

test.describe('demo mode and preflight (DEM-1, DEM-2)', () => {
  test('[DEM-1] demo mode refuses to start on a test pack, and names it', async ({ page }) => {
    await chooseLanguageAndRegion(page);
    await expect(page.getByTestId('first-name')).toBeVisible();
    await page.goto('/demo');
    await expect(page.getByTestId('demo-state')).toHaveAttribute('data-demo', 'false');
    await page.getByTestId('demo-start').click();
    const refused = page.getByTestId('demo-refused');
    await expect(refused).toBeVisible();
    await expect(refused.locator('[data-problem="fixture_pack"]').first()).toBeVisible();
    // It refused, so nothing changed: still off, and no demo students were made.
    await expect(page.getByTestId('demo-state')).toHaveAttribute('data-demo', 'false');
    await expect(page.getByTestId('demo-ready')).toHaveCount(0);
    await page.goto('/');
    await expect(page.getByTestId('profile-Asha')).toHaveCount(0);
  });

  test('[DEM-2] preflight is red when any check fails, and every red check says why', async ({ page }) => {
    await chooseLanguageAndRegion(page);
    await expect(page.getByTestId('first-name')).toBeVisible();
    await page.goto('/preflight');
    await expect(page.getByTestId('preflight-title')).toBeVisible();
    const items = page.getByTestId('preflight-list').locator('li');
    await expect(items.first()).toBeVisible();
    const flags = await items.evaluateAll((nodes) => nodes.map((node) => ({ ok: node.getAttribute('data-ok'), detail: node.querySelector('p')?.textContent ?? '' })));
    expect(flags.length).toBeGreaterThan(3);
    const anyRed = flags.some((flag) => flag.ok === 'false');
    // A test pack, no server and no real voices cannot make every check green.
    expect(anyRed).toBe(true);
    await expect(page.getByTestId('preflight-summary')).toHaveAttribute('data-green', 'false');
    for (const flag of flags.filter((item) => item.ok === 'false')) expect(flag.detail.trim()).not.toBe('');
  });
});

