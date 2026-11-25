import { expect, test, type Page } from '@playwright/test';

const IDENTIFIERS = ['Rahul', 'Deshpande', '98201', '44321', '9822012345', 'PN-448812', '411038', 'Meera', 'Kulkarni', 'Kothrud', 'Swiftbite', 'Sahyadri'];

async function open(page: Page, path = '/') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(path);
  await expect(page.getByText('App Check verified')).toBeVisible({ timeout: 20_000 });
  return errors;
}

test('workspace loads with no console errors and live pattern highlights', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Knee: ortho referral' }).click();
  await expect(page.getByText(/1\d identifier\(s\) highlighted by patterns/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('Lite shield referral: review gate, manual redaction, nothing identifying on the wire, names restored', async ({ page }) => {
  await open(page);
  const bodies: string[] = [];
  page.on('request', (r) => r.url().includes('firebasevertexai') && bodies.push(r.postData() ?? ''));

  await page.getByRole('button', { name: 'Knee: ortho referral' }).click();
  await page.getByRole('button', { name: 'Scan for identifiers' }).click();
  await expect(page.getByText('Lite shield: check the highlights and confirm')).toBeVisible();

  // Manually redact what patterns cannot know about.
  for (const [word, type] of [['Kothrud', 'PLACE'], ['Swiftbite', 'ORG'], ['Sahyadri Hospital', 'ORG']] as const) {
    await page.locator('#manual-type').selectOption(type);
    await page.evaluate((w) => {
      const box = document.querySelector('[aria-label="Detected identifiers"]')!;
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
        const i = n.data.indexOf(w);
        if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length); getSelection()!.removeAllRanges(); getSelection()!.addRange(r); return; }
      }
    }, word);
    await page.getByRole('button', { name: 'Redact selection' }).click();
  }

  // Sending without confirming the review is refused.
  await page.getByRole('button', { name: 'Send redacted text to Gemini' }).click();
  await expect(page.getByRole('alert')).toContainText('I reviewed the highlighted text');
  expect(bodies).toHaveLength(0);

  await page.getByRole('checkbox', { name: /I reviewed the highlighted text/ }).check();
  await page.getByRole('button', { name: 'Send redacted text to Gemini' }).click();
  await expect(page.getByRole('tab', { name: 'Final' })).toBeVisible({ timeout: 60_000 });

  // >1 only if a transient cloud error triggered a retry; every request is checked.
  expect(bodies.length).toBeGreaterThan(0);
  for (const body of bodies) {
    for (const id of IDENTIFIERS) expect(body, `"${id}" must not leave the device`).not.toContain(id);
    expect(body).toMatch(/\[PERSON_1\]/);
  }

  await expect(page.locator('.restored').first()).toBeVisible();
  await expect(page.getByText('Ledger receipt + redacted copy saved to Firestore')).toBeVisible({ timeout: 30_000 });

  // Same anonymous user: the receipt is on the ledger, with zero identifiers.
  await page.getByRole('link', { name: 'Egress ledger' }).first().click();
  const receipt = page.locator('li button').first();
  await expect(receipt).toContainText('0 identifiers', { timeout: 20_000 });
  await receipt.click();
  const payload = await page.locator('li pre').first().innerText();
  for (const id of IDENTIFIERS) expect(payload).not.toContain(id);
});

test('offline without an on-device model: blocked, input preserved, no request', async ({ page, context }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ankle sprain: patient summary' }).click();
  await context.setOffline(true);
  await expect(page.getByText('Unavailable offline').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Scan for identifiers|Run on this device/ })).toBeDisabled();
  await expect(page.getByLabel('Clinical note')).toHaveValue(/Lakshmi Iyer/);
  await context.setOffline(false);
});

test('fresh user: ledger empty state', async ({ page }) => {
  await open(page, '/ledger');
  await expect(page.getByText('Nothing has left this device yet.')).toBeVisible({ timeout: 20_000 });
});

test('eval lab: pattern baseline runs locally', async ({ page }) => {
  await open(page, '/lab');
  await page.getByRole('button', { name: 'Run patterns only' }).click();
  await expect(page.getByRole('row', { name: /Recall · all identifiers/ })).toContainText('%');
});

for (const path of ['/', '/ledger', '/lab', '/how', '/diag'])
  test(`mobile 390px has no horizontal scroll: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, path);
    if (path === '/') await page.getByRole('button', { name: 'Knee: ortho referral' }).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
