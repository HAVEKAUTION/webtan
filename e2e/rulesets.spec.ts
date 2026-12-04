import { expect, test } from '@playwright/test';

/** Rule sets (D217): pick a set, change a rule, save your own, see it picked again. */
test('rule sets apply in one pick and your own set is remembered', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Rules/ }).click();
  const rules = page.getByLabel(/^Rules/);
  await expect(rules).toHaveValue('standard');
  await rules.selectOption('quick');
  await page.getByText('More options').click();
  await expect(page.getByLabel(/^Points to win/)).toHaveValue('8');
  await page.getByLabel(/^Points to win/).fill('9');
  await expect(rules).toHaveValue('own');
  await page.getByRole('button', { name: 'Save these rules' }).click();
  await page.getByLabel('Rule set name').fill('Nines');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(rules.locator('option:checked')).toHaveText('Nines');
  await rules.selectOption('standard');
  await expect(page.getByLabel(/^Points to win/)).toHaveValue('10');
  await rules.selectOption({ label: 'Nines' });
  await expect(page.getByLabel(/^Points to win/)).toHaveValue('9');
});

test('rule extras: an own development deck and the other extras start a game (D220)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Rules/ }).click();
  await page.getByText('More options').click();
  await page.getByLabel(/^2 and 12/).selectOption('yes');
  await page.getByLabel(/^Starting resources/).selectOption('both');
  await page.getByLabel(/^Development deck/).selectOption('own');
  await page.getByLabel('Knight', { exact: true }).fill('3');
  await expect(page.getByText(/cards \(at most 50\)/)).toBeVisible();
  await expect(page.getByLabel(/^Rules/)).toHaveValue('own');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  expect(errors).toEqual([]);
});

test('duel seat bidding: bid for the first seat, the bot bids, and setup starts (D221)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel(/^Players/).selectOption('2');
  await page.getByRole('tab', { name: /^Rules/ }).click();
  await page.getByText('More options').click();
  await page.getByLabel(/^First seat/).selectOption('bid');
  await page.getByRole('button', { name: 'Start' }).click();
  const bids = page.getByRole('group', { name: 'Bid for the first seat' });
  await expect(bids).toBeVisible({ timeout: 30000 });
  await bids.getByRole('button', { name: '+5' }).click();
  // a bid of 5 beats the bot's, so we place first
  await expect(page.getByText(/place a settlement/).first()).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.emblem-bid')).toHaveText('+5');
  expect(errors).toEqual([]);
});
