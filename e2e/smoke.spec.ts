import { expect, test } from '@playwright/test';
import { setupSave } from './support/midgame';

/** ROADMAP M3: start a game with 4 bots in a real browser; it must finish with no page errors. */
test('a 4-bot game plays to the end', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // a shader that fails to compile only logs an error (the sea went blank once, 2026-12-01)
  page.on('console', (m) => {
    if (m.type() === 'error' && /Shader Error|not compiled/.test(m.text()))
      errors.push(m.text().slice(0, 300));
  });

  await page.goto('/');
  await expect(page.getByText('Settle the island')).toBeVisible();
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();

  const kinds = page.locator('.who-plays');
  await expect(kinds).toHaveCount(4);
  for (let i = 0; i < 4; i++) await kinds.nth(i).getByRole('radio', { name: 'Normal' }).click();
  await page.getByRole('tab', { name: /^Rules/ }).click();
  await page.getByText('More options').click();
  await page.getByLabel(/Bot speed/).selectOption('30');
  await page.getByLabel(/Seed/).fill('e2e-smoke-1');
  await page.getByRole('button', { name: 'Start' }).click();

  await expect(page.getByRole('heading', { name: /wins!/ })).toBeVisible({ timeout: 200_000 });
  await expect(page.getByText('The story of the game')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the rule book opens from the menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^How to play/ }).click();
  await page.getByRole('button', { name: 'Where you may build' }).click();
  await expect(page.getByRole('heading', { name: 'Where you may build' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog', { name: 'How to play' })).toHaveCount(0);
});

test('pass-and-play covers the screen between two humans', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page
    .getByRole('radiogroup', { name: 'Seat 2: who plays' })
    .getByRole('radio', { name: 'Human' })
    .click();
  await expect(page.getByLabel(/Hide each player's cards/)).toBeChecked();
  await page.getByRole('button', { name: 'Start' }).click();

  const curtain = page.locator('.pass-curtain');
  await expect(curtain).toBeVisible();
  await curtain.getByRole('button').click();
  await expect(curtain).toHaveCount(0);
});

test('a 6-bot game on the large island plays to the end', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // a shader that fails to compile only logs an error (the sea went blank once, 2026-12-01)
  page.on('console', (m) => {
    if (m.type() === 'error' && /Shader Error|not compiled/.test(m.text()))
      errors.push(m.text().slice(0, 300));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel(/^Players/).selectOption('6');
  const kinds = page.locator('.who-plays');
  await expect(kinds).toHaveCount(6);
  for (let i = 0; i < 6; i++) await kinds.nth(i).getByRole('radio', { name: 'Normal' }).click();
  await page.getByRole('tab', { name: /^Rules/ }).click();
  await page.getByText('More options').click();
  await page.getByLabel(/Bot speed/).selectOption('30');
  await page.getByLabel(/Seed/).fill('e2e-six-1');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: /wins!/ })).toBeVisible({ timeout: 200_000 });
  expect(errors).toEqual([]);
});

test('a damaged save is set aside with a message, not a crash', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'webtan.save.v1',
      JSON.stringify({
        log: { seed: 'x', config: {}, map: {}, actions: [{ type: 'nonsense' }] },
        seats: [],
        botDelayMs: 0,
      }),
    ),
  );
  await page.reload();
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('alert')).toContainText('could not be opened');
  await expect(page.getByRole('button', { name: 'Download it' })).toBeVisible();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('webtan.save.v1'))).toBeNull();
  expect(errors).toEqual([]);
});
test('the first settlement and road can be placed with the keyboard alone (flat board)', async ({ page }) => {
  // start at your own setup turn (a fixed save), so no bot is moving while the keys are pressed
  await page.addInitScript((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), setupSave());
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  await page.keyboard.press('d');
  const corner = page.getByRole('button', { name: /^Corner touching/ }).first();
  // press on the element itself: a re-render between focus() and a page-level key press could drop the focus
  await corner.press('Enter');
  const confirm = page.getByRole('dialog', { name: 'Confirm build' });
  await expect(confirm).toBeVisible();
  // the Build button takes focus by itself, so Enter confirms
  await expect(confirm.getByTitle('Build (Enter)')).toBeFocused();
  await page.keyboard.press('Enter');
  const edge = page.getByRole('button', { name: /^(Edge between|Coast edge)/ }).first();
  await expect(edge).toBeVisible({ timeout: 5000 });
  await edge.press(' ');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^(Edge between|Coast edge)/ })).toHaveCount(0, {
    timeout: 5000,
  });
});
test('menu panels and the in-game menu can always be closed (button and Esc)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.home-panel')).toHaveCount(0);
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.home-panel')).toHaveCount(0);
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  // sound lives in the game menu now (D193: a lighter toolbar); Esc closes it
  await page.getByRole('button', { name: /^Game menu/ }).click();
  const menu = page.getByRole('dialog', { name: 'Game menu' });
  await expect(menu.locator('.menu-fold > summary', { hasText: 'Settings' })).toBeVisible(); // folded (D235)
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
});

test('each bot can have its own difficulty (D195)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^New game/ }).click();
  const seat = page.getByRole('radiogroup', { name: 'Seat 2: who plays' });
  await expect(seat.getByRole('radio')).toHaveText(['Human', 'Easy', 'Normal', 'Hard', 'Expert']);
  await seat.getByRole('radio', { name: 'Expert' }).click();
  await expect(seat.getByRole('radio', { name: 'Expert' })).toHaveAttribute('aria-checked', 'true');
  const third = page.getByRole('radiogroup', { name: 'Seat 3: who plays' });
  await expect(third.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true');
});
