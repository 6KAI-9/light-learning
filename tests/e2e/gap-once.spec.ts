// ENG-3: a Near gap shows once under its test ID. The P2 review saw it twice; it no longer does, so this guards it.
import { expect, test } from './support/harness';
import { openMatch, setUpAsha } from './support/flow';

test('[ENG-3] a Near gap is on the screen once under its test ID', async ({ page }) => {
  await setUpAsha(page);
  await openMatch(page, 'd');
  await expect(page.getByTestId('gap-cond_fixture_d_age')).toHaveCount(1);
});
