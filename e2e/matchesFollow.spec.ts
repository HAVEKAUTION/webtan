import { expect, test, type Page } from '@playwright/test';

/** Recent matches follow the account (D253, owner 2026-12-05: "I've signed into my discord ... I don't see any matches"). */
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

const played = [
  {
    key: 'e2e-game-1',
    date: '2026-12-05T09:00:00.000Z',
    placement: 1,
    players: 3,
    points: 12,
    winner: 'Me',
    names: ['Me', 'Bot A', 'Bot B'],
    log: { seed: 'e2e', actions: [] },
  },
];

test('a game played on one device shows in Matches on another after signing in', async ({ browser }) => {
  const first = await browser.newContext();
  const page = await first.newPage();
  await page.addInitScript((g) => {
    if (!localStorage.getItem('webtan.recent.v1')) localStorage.setItem('webtan.recent.v1', g);
  }, JSON.stringify(played));
  await fingerprintReader(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Account' }).click();
  await page.getByLabel('Name others will see').fill('Two Devices');
  await page.getByLabel('I am 13 or older').check();
  const sent = page.waitForResponse(
    (r) => r.url().endsWith('/api/matches') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create with a passkey' }).click();
  const code = (await page.locator('.pf-code').textContent())!.trim();
  expect((await sent).ok()).toBe(true);
  await first.close(); // that device lets go of the account

  // a different device: nothing stored, sign in with the recovery code
  const second = await browser.newContext();
  const other = await second.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Your profile' }).click();
  await other.getByRole('tab', { name: 'Account' }).click();
  await other.getByRole('button', { name: /recovery code/ }).click();
  await other.getByLabel('Recovery code').fill(code);
  await other.getByRole('button', { name: 'Sign in', exact: true }).click();
  await other.getByLabel("I've saved it somewhere safe").check();
  await other.getByRole('button', { name: 'Done' }).click();
  await other.getByRole('tab', { name: 'Matches' }).click();
  await expect(other.getByText('12 points · 3 players')).toBeVisible();
  await second.close();
});
