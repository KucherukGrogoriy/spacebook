import { test, expect } from '@playwright/test';

test('Конфликт 409: занятое время → возврат на шаг 2 → свободное время', async ({ page, request }) => {
  const meta = await (await request.get('/api/meta')).json();
  const weekday = meta.fixtureDates.weekday;

  await page.goto('/booking/2/2');

  await page.fill('input[name="date"]', weekday);
  await page.fill('input[name="startHour"]', '12');
  await page.fill('input[name="hours"]', '2');
  await page.fill('input[name="people"]', '2');

  await page.click('#next-step');
  await page.click('#next-step');
  await page.click('#next-step');

  await page.waitForURL(/\/booking\/2\/2/);
  await expect(page.locator('#form-error')).toContainText('занято');
  await expect(page.locator('#step-content')).toContainText('12:00 — 14:00');

  await page.fill('input[name="startHour"]', '9');
  await page.click('#next-step');
  await page.click('#next-step');
  await page.click('#next-step');

  await page.waitForURL(/\/confirmation\/\d+/);
  await expect(page.locator('#booking-result')).toContainText('Номер брони');
});