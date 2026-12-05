import { expect, test } from '@playwright/test'

test('loads the Persian application', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'زندگی در هفته‌ها' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
})
