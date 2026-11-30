import { expect, test, type Page } from '@playwright/test';

/**
 * Accounts with real passkeys (owner 2026-12-01: "very safe, secure"). Chrome's virtual authenticator stands in
 * for a phone's fingerprint reader, so the whole sign-up and sign-in ceremony is checked against the real server.
 */
async function fingerprintReader(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

test('create an account with a passkey, sign out, sign back in, recover, delete', async ({ page }) => {
  await fingerprintReader(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();

  // sign up: a friendly name and the 13+ tick are needed
  await page.getByLabel('Name others will see').fill('Sh1tlord');
  await expect(page.getByText('Please pick a friendlier name.')).toBeVisible();
  await page.getByLabel('Name others will see').fill('Test Sailor');
  const create = page.getByRole('button', { name: 'Create with a passkey' });
  await expect(create).toBeDisabled();
  await page.getByLabel('I am 13 or older').check();
  await create.click();

  // the recovery code is shown once and must be acknowledged
  const code = (await page.locator('.pf-code').textContent())!.trim();
  expect(code).toMatch(/^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
  await expect(page.getByRole('button', { name: 'Done' })).toBeDisabled();
  await page.getByLabel("I've saved it somewhere safe").check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: 'Signed in as Test Sailor' })).toBeVisible();

  // a reload keeps you signed in (cookie), and page scripts can't see the cookie
  await page.reload();
  expect(await page.evaluate(() => document.cookie)).not.toContain('webtan_sid');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await expect(page.getByRole('heading', { name: 'Signed in as Test Sailor' })).toBeVisible();

  // sign out, then back in with the passkey
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByRole('heading', { name: 'Signed in as Test Sailor' })).toBeVisible();

  // sign out, recover with the code: a new code replaces it
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: /recovery code/ }).click();
  await page.getByLabel('Recovery code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const fresh = (await page.locator('.pf-code').textContent())!.trim();
  expect(fresh).not.toBe(code);
  await page.getByLabel("I've saved it somewhere safe").check();
  await page.getByRole('button', { name: 'Done' }).click();

  // delete needs DELETE typed
  await page.getByRole('button', { name: 'Delete my account...' }).click();
  await page.getByLabel('Type DELETE').fill('DELETE');
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
  // the old passkey no longer signs anyone in
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByText(/isn't linked to an account/)).toBeVisible();
});

test('progress follows the account to another device', async ({ browser }) => {
  // device A: some progress, then an account
  const a = await browser.newContext();
  const pa = await a.newPage();
  await fingerprintReader(pa);
  await pa.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(
      'webtan.progress.v1',
      JSON.stringify({
        version: 1,
        xp: 300,
        shells: 0,
        achievements: { firstWin: '2026-12-01T10:00:00.000Z' },
        stats: { played: 3, wins: 1 },
        counted: [],
      }),
    );
  });
  await pa.goto('/');
  await pa.getByRole('button', { name: 'Your profile' }).click();
  await pa.getByRole('tab', { name: 'Account' }).click();
  await pa.getByLabel('Name others will see').fill('Two Devices');
  await pa.getByLabel('I am 13 or older').check();
  await pa.getByRole('button', { name: 'Create with a passkey' }).click();
  const code = (await pa.locator('.pf-code').textContent())!.trim();
  await pa.waitForTimeout(500); // the first upload happens on sign-in

  // device B: fresh, nothing saved; recovering brings the progress over
  const b = await browser.newContext();
  const pb = await b.newPage();
  await pb.goto('/');
  await pb.getByRole('button', { name: 'Your profile' }).click();
  await expect(pb.locator('.pf-level-badge')).toHaveText('1');
  await pb.getByRole('tab', { name: 'Account' }).click();
  await pb.getByRole('button', { name: /recovery code/ }).click();
  await pb.getByLabel('Recovery code').fill(code);
  await pb.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(pb.locator('.pf-level-badge')).toHaveText('3');
  await expect(pb.locator('.profile-screen h1')).toHaveText('Two Devices');
  await a.close();
  await b.close();
});
