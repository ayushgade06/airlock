import { expect, test } from '@playwright/test';

// Captures README/submission screenshots. Run with: SCREENS=1 npx playwright test screens
test.skip(!process.env.SCREENS, 'screenshots only on demand');
test.use({ colorScheme: 'light', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

test('capture screens', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('App Check verified')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Dismiss onboarding' }).click();
  await page.getByRole('button', { name: 'Knee: ortho referral' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/screens/1-workspace-highlights.png' });

  await page.getByRole('button', { name: 'Scan for identifiers' }).click();
  await expect(page.getByText('What leaves this device')).toBeVisible();
  await page.screenshot({ path: 'docs/screens/2-review-outbound.png' });
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.screenshot({ path: 'public/og.png' });
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByRole('checkbox', { name: /I reviewed/ }).check();
  await page.getByRole('button', { name: 'Send redacted text to Gemini' }).click();
  await expect(page.getByRole('tab', { name: 'Final' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Ledger receipt + redacted copy saved to Firestore')).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'docs/screens/3-final-restored.png' });
  await page.getByRole('tab', { name: 'What the cloud saw' }).click();
  await page.screenshot({ path: 'docs/screens/4-cloud-view.png' });

  await page.getByRole('link', { name: 'Egress ledger' }).first().click();
  await page.locator('li button').first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screens/5-ledger.png' });

  await page.getByRole('link', { name: 'How it works' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screens/6-how-it-works.png', fullPage: true });

  await page.getByRole('link', { name: 'Eval lab' }).first().click();
  await page.getByRole('button', { name: 'Run patterns only' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screens/7-eval-lab.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Workspace' }).first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/screens/8-mobile.png' });
});
