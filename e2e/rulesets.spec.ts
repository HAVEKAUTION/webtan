import { expect, test } from '@playwright/test';

/** Rule sets (D217): pick a set, change a rule, save your own, see it picked again. */
test('rule sets apply in one pick and your own set is remembered', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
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
