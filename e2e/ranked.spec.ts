import { expect, test, type Browser, type Page } from '@playwright/test';

/** Ranked matchmaking (RELEASE_PLAN 1.4, D161): four signed-in players press Play ranked and meet at one game. */
async function player(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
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
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await page.getByLabel('Name others will see').fill(name);
  await page.getByLabel('I am 13 or older').check();
  await page.getByRole('button', { name: 'Create with a passkey' }).click();
  await page.getByLabel("I've saved it somewhere safe").check();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  return page;
}

test('four players queue for ranked and are seated together in one game that starts by itself', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const names = ['Queue Ana', 'Queue Ben', 'Queue Cat', 'Queue Dov'];
  const pages = await Promise.all(names.map((n) => player(browser, n)));
  for (const p of pages) {
    await p.getByRole('button', { name: /^Multiplayer/ }).click();
    await p.getByRole('tab', { name: 'Ranked' }).click();
    await p.getByRole('button', { name: 'Play ranked' }).click();
    await expect(p.getByRole('dialog', { name: 'Finding a ranked game' })).toBeVisible();
  }
  for (const p of pages) {
    await expect(p.locator('.banners')).toBeVisible({ timeout: 30_000 });
    for (const n of names) await expect(p.locator('.banners').getByText(n)).toBeVisible();
  }
});

test('four players start weekly cup runs and meet at one cup match on the cup map (D219)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const names = ['Cup Ana', 'Cup Ben', 'Cup Cat', 'Cup Dov'];
  const pages = await Promise.all(names.map((n) => player(browser, n)));
  for (const p of pages) {
    await p.getByRole('button', { name: /^Multiplayer/ }).click();
    await p.getByRole('tab', { name: 'Cup' }).click();
    await expect(p.locator('.cup-head b')).toBeVisible();
    await p.getByRole('button', { name: 'Start a cup run' }).click();
    await expect(p.getByRole('dialog', { name: 'Finding a cup match' })).toBeVisible();
  }
  for (const p of pages) {
    await expect(p.locator('.banners')).toBeVisible({ timeout: 30_000 });
    for (const n of names) await expect(p.locator('.banners').getByText(n)).toBeVisible();
  }
});
