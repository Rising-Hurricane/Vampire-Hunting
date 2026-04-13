const { test, expect } = require('@playwright/test');

test('capture screenshot', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await expect(page.locator('#instructions')).toBeVisible();

  // Try to start game
  await page.locator('#instructions').click();
  // Wait a bit for Three.js scene to render
  await page.waitForTimeout(1000);

  await page.screenshot({ path: 'screenshot.png' });
});
