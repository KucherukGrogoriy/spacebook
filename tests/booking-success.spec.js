import { test, expect } from '@playwright/test';

test('Успешная бронь: мастер → подтверждение', async ({ page, request }) => {
  const meta = await (await request.get('/api/meta')).json();
  const weekday = meta.fixtureDates.weekday;

  await page.goto('/booking/2/2');
  await page.fill('input[name="date"]', weekday);
  await page.fill('input[name="startHour"]', '16');
  await page.fill('input[name="hours"]', '2');
  await page.fill('input[name="people"]', '2');
  await page.click('#next-step');
  await page.click('#next-step');
  await page.click('#next-step');
  await page.waitForURL(/\/confirmation\/\d+/);
  await expect(page.locator('#booking-result')).toContainText('Номер брони');
});