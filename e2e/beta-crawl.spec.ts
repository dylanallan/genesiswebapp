import { test, expect } from '@playwright/test';
import { collectProblems, installMockBackend, signIn, type MockState, type Problem } from './support/mockBackend';
import fs from 'node:fs';

// "Beta tester": signs in and opens EVERY dashboard feature, recording crashes, error boundaries
// and console errors. Run with:  npm run test:beta   (needs VITE_SUPABASE_URL=https://mock.supabase.co)
test.describe.configure({ mode: 'serial' });

const state: MockState = { subscribed: false, calls: [], chatQuotaExceeded: false };
const problems: Problem[] = [];
let current = 'startup';

test.beforeEach(async ({ page, context }) => {
  await signIn(context);
  await installMockBackend(page, state);
  collectProblems(page, problems, () => current);
});

test('signed-out visitors see the offer and can send a request', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await installMockBackend(page, state);
  await page.route((u) => u.pathname === '/', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 200, body: 'ok' }) : route.fallback()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /keep your family/i })).toBeVisible();
  await page.getByLabel('Your name').fill('Test Person');
  await page.getByLabel('Email').fill('someone@example.com');
  await page.getByLabel(/which family/i).fill('My grandmother');
  // Before Netlify captures the form, the visitor must get an email link and no success message.
  await page.getByRole('button', { name: 'Ask about a family booklet' }).click();
  await expect(page.getByRole('link', { name: 'send this as an email' })).toHaveAttribute('href', /^mailto:.*someone%40example\.com/);
  await expect(page.getByRole('status')).toContainText('not received it yet');
  // Netlify strips the attribute once it captures the form.
  await page.evaluate(() => document.querySelector('form[data-netlify]')?.removeAttribute('data-netlify'));
  await page.getByLabel('Your name').fill('Test Person');
  await page.getByLabel('Email').fill('someone@example.com');
  await page.getByLabel(/which family/i).fill('My grandmother');
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/'),
    page.getByRole('button', { name: 'Ask about a family booklet' }).click(),
  ]);
  expect(req.postData()).toContain('form-name=booklet-request');
  await expect(page.getByRole('status')).toContainText('have not been charged');
  for (const [path, title] of [['/privacy', 'Privacy policy'], ['/terms', 'Terms of service']]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
});

test('signed-out visitors can reach the sign-in form', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await installMockBackend(page, state);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: /welcome to genesis heritage/i })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeVisible();
});

test('forgot password sends a reset email', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await installMockBackend(page, state);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await expect(page.getByLabel('Password')).toHaveCount(0);
  await page.getByLabel('Email').fill('someone@example.com');
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().includes('/auth/v1/recover')),
    page.getByRole('button', { name: 'Email me a reset link' }).click(),
  ]);
  expect(JSON.parse(req.postData() ?? '{}').email).toBe('someone@example.com');
  await expect(page.getByText(/reset link is on its way/i)).toBeVisible();
});

test('signed-in user lands on their family tools and sees their plan', async ({ page }) => {
  current = 'home';
  await page.goto('/');
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: 'Family Tree' })).toBeVisible();
  await expect(page.getByRole('button', { name: /hackathon|enterprise/i })).toHaveCount(0);
  await expect(page.getByText('Free', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Upgrade' })).toBeVisible();
});

test('a GEDCOM tree file can be imported', async ({ page }) => {
  current = 'gedcom';
  await page.goto('/dashboard');
  await page.getByLabel(/import a gedcom/i).setInputFiles({
    name: 'tree.ged',
    mimeType: 'text/plain',
    buffer: Buffer.from('0 HEAD\n0 @I1@ INDI\n1 NAME Ada /Test/\n0 @I2@ INDI\n1 NAME Ben /Test/\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 TRLR'),
  });
  await expect(page.getByText('Found 2 people.')).toBeVisible();
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/rest/v1/family_members')),
    page.getByRole('button', { name: 'Import', exact: true }).click(),
  ]);
  const rows = JSON.parse(req.postData() ?? '[]');
  await page.route('**/rest/v1/family_members*', (route) => route.fulfill({ json: rows, headers: { 'access-control-allow-origin': '*' } }));
  await page.reload();
  await page.getByRole('heading', { name: 'Ada Test' }).locator('xpath=ancestor::div[contains(@class,"justify-between")][1]').getByRole('button').first().click();
  await expect(page.getByText('Parents', { exact: true }).locator('..')).toContainText('Ben Test');
  expect(rows).toHaveLength(2);
  expect(rows[0].parent_ids).toEqual([rows[1].id]);
});

test('every dashboard feature opens without crashing', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  current = 'dashboard';
  await page.goto('/dashboard');
  const band = page.locator('div.overflow-x-auto').first();
  await expect(band.locator('button').first()).toBeVisible();
  const names = (await band.locator('button').allInnerTexts()).map((t) => t.trim());
  console.log(`Found ${names.length} features`);

  const report: string[] = [];
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/crawl-progress.txt', '');
  for (let i = 0; i < names.length; i++) {
    current = `feature: ${names[i]}`;
    fs.appendFileSync('test-results/crawl-progress.txt', `${i} ${names[i]}\n`);
    await band.locator('button').nth(i).click({ timeout: 10_000 });
    await page.waitForTimeout(400);
    const body = await page.locator('main').first().innerText({ timeout: 10_000 });
    const crashed = /Component Error|Something went wrong|Application Error|not a valid React component/i.test(body);
    const empty = body.replace(/\s+/g, ' ').trim().length < 40;
    report.push(`${crashed ? 'CRASH' : empty ? 'EMPTY' : 'ok   '}  ${names[i]}`);
    await page.keyboard.press('Escape'); // closes pop-up features, like a user would
    await page.waitForTimeout(150);
    if (process.env.SHOTS) await page.screenshot({ path: `test-results/shots/${String(i).padStart(2, '0')}-${names[i].replace(/\W+/g, '_')}.png` });
  }
  fs.mkdirSync('test-results', { recursive: true });
  fs.writeFileSync('test-results/feature-report.txt', report.join('\n'));
  console.log(report.join('\n'));
  expect(report.filter((r) => !r.startsWith('ok'))).toEqual([]);
});

test('pricing page: free user can start PayPal checkout', async ({ page }) => {
  current = 'pricing';
  await page.goto('/pricing');
  await expect(page.getByRole('heading', { name: /choose your plan/i })).toBeVisible();
  const [req] = await Promise.all([
    page.waitForRequest((r) => r.url().includes('paypal-subscription') && (r.postData() ?? '').includes('"create"')),
    page.getByRole('button', { name: 'Subscribe with PayPal' }).first().click(),
  ]);
  expect(JSON.parse(req.postData() ?? '{}')).toEqual({ action: 'create', plan: 'monthly' });
});

test('pricing page: PayPal payment link and e-Transfer give a reference code', async ({ page }) => {
  current = 'pricing-manual';
  state.manualPayments = true;
  state.autoPayPal = false;
  try {
    await page.goto('/pricing');
    await expect(page.getByRole('button', { name: 'Subscribe with PayPal' })).toHaveCount(0);
    await page.getByRole('button', { name: /Pay with PayPal or card \(\$190\.00 CAD\)/ }).click();
    await expect(page.getByText('GEN-TEST01')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open PayPal checkout' })).toHaveAttribute('href', 'https://www.paypal.com/ncp/payment/TESTYEAR');
    await page.getByRole('button', { name: /Pay by Interac e-Transfer \(\$19\.00 CAD\)/ }).click();
    await expect(page.getByText('pay@example.com')).toBeVisible();
  } finally {
    state.manualPayments = false;
    state.autoPayPal = true;
  }
});

test('pricing page: subscriber sees Pro and can cancel', async ({ page }) => {
  current = 'pricing-pro';
  state.subscribed = true;
  await page.goto('/pricing');
  await expect(page.getByText(/You're on/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel subscription' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Change payment method' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Upgrade' })).toHaveCount(0);
  state.subscribed = false;
});

test.afterAll(() => {
  fs.mkdirSync('test-results', { recursive: true });
  const unique = [...new Map(problems.map((p) => [`${p.where}|${p.text}`, p])).values()];
  fs.writeFileSync('test-results/problems.json', JSON.stringify(unique, null, 2));
  console.log(`\n${unique.length} distinct console/page errors recorded`);
});
