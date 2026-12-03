import { expect, test, type Browser, type Page } from '@playwright/test';

/** Friends (owner list 2026-12-01): two players add each other, see each other online, invite and join. */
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
  await page.getByRole('tab', { name: 'Friends' }).click();
  return page;
}

test('add a friend by code, accept, see them online, invite to a table, join from the pop-up', async ({
  browser,
}) => {
  const ana = await player(browser, 'Ana Friend');
  const ben = await player(browser, 'Ben Friend');
  const benCode = (await ben.locator('.fr-code code').textContent())!.trim();

  await ana.getByLabel("A friend's code").fill(benCode);
  await ana.getByRole('button', { name: 'Add friend' }).click();
  await expect(ana.getByText('Ben Friend')).toBeVisible();

  await ben.reload();
  await ben.getByRole('button', { name: 'Your profile' }).click();
  await ben.getByRole('tab', { name: 'Friends' }).click();
  await ben.getByRole('button', { name: 'Accept' }).click();
  await expect(ben.locator('.fr-list li.online', { hasText: 'Ana Friend' })).toBeVisible();
  // her player card (D144)
  await ben.locator('.fr-list li.online').getByRole('button', { name: 'Ana Friend', exact: true }).click();
  await expect(
    ben.getByRole('dialog', { name: 'Player card' }).getByRole('heading', { name: 'Ana Friend' }),
  ).toBeVisible();
  await ben.getByRole('dialog', { name: 'Player card' }).getByRole('button', { name: 'Close' }).click();

  // Ana opens a table and invites Ben from the lobby
  await ana.reload();
  await ana.getByRole('button', { name: /^Multiplayer/ }).click();
  await ana.getByRole('button', { name: 'Create a table' }).click();
  const table = (await ana.locator('.table-code b').textContent())!.trim();
  await ana.locator('.invite-friends').getByRole('button', { name: 'Invite' }).click();
  await expect(ana.locator('.invite-friends').getByText('Invited')).toBeVisible();

  // Ben gets a pop-up on the main menu with Join right on it (owner 2026-12-05: invites were hard to find); the
  // invite is also at the top of every Multiplayer tab, and on Ana's own row under Friends
  await ben.reload();
  const popup = ben.getByRole('alertdialog', { name: 'Table invite' });
  await expect(popup).toContainText('Ana Friend');
  await expect(popup).toContainText('invited you to their table');
  await ben.getByRole('button', { name: /^Multiplayer/ }).click();
  await expect(popup).toBeHidden();
  await expect(ben.locator('.invite-list')).toContainText('Ana Friend');
  await ben.getByRole('tab', { name: /Friends/ }).click();
  const row = ben.locator('.mp-friends li.invited');
  await expect(row).toContainText('Ana Friend');
  await expect(row).toContainText('Invited you to their table');
  await ben.getByRole('button', { name: /^Multiplayer/ }).click(); // close the panel: the pop-up is back
  await popup.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(ben.locator('.table-code b')).toHaveText(table);
});
