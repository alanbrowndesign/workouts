import { test, expect, type ConsoleMessage, type Page } from '@playwright/test';

// One smoke flow that exercises the same paths a user does on first launch:
// create exercise → create routine → start workout → log a set → finish →
// see it in calendar. Console errors fail the test, so any Dexie/liveQuery
// transaction errors surface immediately.
test('smoke: end-to-end happy path', async ({ page, context }) => {
  await context.addInitScript(() => indexedDB.deleteDatabase('workouts'));

  const errors: string[] = [];
  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Routines' })).toBeVisible();

  // Visit each tab so anything that crashes on initial render shows up.
  for (const tab of ['Calendar', 'Exercises', 'Progress', 'Settings']) {
    await tapTab(page, tab);
  }

  // Add an exercise.
  await tapTab(page, 'Exercises');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByPlaceholder('Bench press').fill('Test bench');
  await page.getByPlaceholder('Chest').fill('Chest');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Test bench' })).toBeVisible();

  // Add a routine that uses the exercise.
  await tapTab(page, 'Routines');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByPlaceholder('Push Day').fill('Smoke Routine');
  await page.getByRole('button', { name: 'Create' }).click();
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByRole('button', { name: 'Test bench' }).click();
  await page.getByRole('button', { name: /Add 1|Done/ }).click();
  await page.getByRole('button', { name: 'Save' }).click();

  // Start the workout.
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Smoke Routine' })).toBeVisible();

  // Log the first set with the default values.
  const logButtons = page.getByRole('button', { name: 'Log set' });
  await logButtons.first().click();

  // Finish the workout.
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Save workout' }).click();

  // Calendar should show today's workout.
  await tapTab(page, 'Calendar');
  await expect(page.getByText('Smoke Routine').first()).toBeVisible();

  expect(errors, `console errors:\n${errors.join('\n')}`).toEqual([]);
});

async function tapTab(page: Page, label: string) {
  await page.getByRole('link', { name: label }).click();
  await expect(page.getByRole('heading', { name: label })).toBeVisible();
}
