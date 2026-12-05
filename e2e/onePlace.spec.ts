import { expect, test, type Page } from '@playwright/test';

/** One place at a time (D252, owner 2026-12-05): a signed-in account plays in one window (or Discord) at once. */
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

test('a second window is asked to Play here, and the first one stops when it does', async ({
  page,
  context,
}) => {
  await fingerprintReader(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await page.getByLabel('Name others will see').fill('Two Windows');
  await page.getByLabel('I am 13 or older').check();
  await page.getByRole('button', { name: 'Create with a passkey' }).click();
  await page.getByLabel("I've saved it somewhere safe").check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('heading', { name: 'Signed in as Two Windows' })).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  // the same account in a second window (same browser, so signed in too)
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByRole('heading', { name: 'Webtan is open somewhere else' })).toBeVisible();
  await expect(second.getByText('in another browser window')).toBeVisible();
  await second.getByRole('button', { name: 'Play here instead' }).click();
  await expect(second.getByRole('alertdialog')).toHaveCount(0);

  // the first window hears at once (D271: told over its watch connection); if a busy machine dropped that
  // connection, coming back to the tab makes the old check-in run instead
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('heading', { name: 'You opened Webtan somewhere else' })).toBeVisible({
    timeout: 6000,
  });

  // closing the second window lets go at once, and the first is handed the game back by itself (D271)
  await second.close();
  await expect(page.getByRole('alertdialog')).toHaveCount(0, { timeout: 6000 });
});
