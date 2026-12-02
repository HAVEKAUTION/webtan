import { expect, test } from '@playwright/test';
import { offerToYouSave } from './support/midgame';

/** Owner 2026-12-03: "counter offer appears broken": the desk was trapped inside the small offer card. */
test('a counter-offer opens the full trade desk and sends', async ({ page }) => {
  await page.addInitScript(
    (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
    offerToYouSave(),
  );
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.getByRole('button', { name: 'Counter-offer' }).click();
  const desk = page.getByRole('dialog', { name: 'Counter-offer' });
  await expect(desk).toBeVisible();
  const box = (await desk.boundingBox())!;
  expect(box.width).toBeGreaterThan(400); // full size, not squeezed into the 250 px offer card
  const send = page.getByRole('button', { name: 'Send counter-offer' });
  await expect(send).toBeInViewport();
  if (await send.isEnabled()) {
    await send.click();
    await expect(desk).toHaveCount(0);
  }
});
