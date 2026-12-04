import { expect, test } from '@playwright/test';

/** The Map workshop (D256): everything about maps in one place, straight from the main menu. */
test('the Map workshop shows this week, the shelf and my islands, and plays a map', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Map workshop/ }).click();
  await expect(page.getByRole('heading', { name: 'Map workshop' })).toBeVisible();

  // this week: the ranked map and the cup map, each with the time left
  await expect(page.getByText(/^Ranked: /)).toBeVisible();
  await expect(page.getByText(/Cup|Open|Dash|Classic/).first()).toBeVisible();
  await expect(page.getByText(/days? left/).first()).toBeVisible();

  // the shelf plays a named island against bots: New game opens with it picked
  await page.getByRole('tab', { name: 'Map shelf' }).click();
  await page.getByRole('button', { name: /^Lagoon/ }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await expect(page.getByText(/on \*?\*?Lagoon|Lagoon/).first()).toBeVisible();

  // Back to the workshop, then the builder and back
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /^Map workshop/ }).click();
  await page.getByRole('tab', { name: /^My islands/ }).click();
  await expect(page.getByText('Islands you build and save appear here.')).toBeVisible();
  await page.getByRole('button', { name: 'Build an island' }).click();
  await expect(page.getByLabel('Island name')).toBeVisible();
  await page.getByRole('button', { name: '‹ Back' }).click();
  await expect(page.getByRole('heading', { name: 'Map workshop' })).toBeVisible();
  expect(errors).toEqual([]);
});
