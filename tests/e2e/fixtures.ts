import { expect as playwrightExpect, test as base, type Page } from '@playwright/test'

export const expect = playwrightExpect

/** Fixed civil time makes date boundaries and due-now reminders reproducible. */
export const FIXED_NOW = new Date('2026-04-15T09:00:00.000Z')

export const test = base.extend<{ cleanApp: Page }>({
  cleanApp: async ({ page }, use) => {
    await page.clock.install({ time: FIXED_NOW })
    await page.goto('/')
    await page.evaluate(async () => {
      localStorage.clear()
      sessionStorage.clear()
      if (indexedDB.databases) {
        for (const db of await indexedDB.databases()) {
          if (db.name) await new Promise<void>((resolve, reject) => {
            const request = indexedDB.deleteDatabase(db.name!)
            request.onsuccess = () => resolve()
            request.onerror = () => reject(request.error)
            request.onblocked = () => resolve()
          })
        }
      }
    })
    await page.reload()
    await use(page)
  },
})

export async function finishPersianOnboarding(page: Page) {
  await expect(page.getByRole('heading', { name: 'نام و تصویر پروفایل' })).toBeVisible()
  await page.getByRole('textbox', { name: 'نام' }).fill('آرمان')
  await page.getByRole('button', { name: 'ادامه' }).click()
  // Birth date field is expected to accept Persian Jalali input.
  await page.getByLabel('تاریخ تولد').fill('۱۴۰۳/۰۱/۰۱')
  await page.getByRole('button', { name: 'ادامه' }).click()
  await expect(page.getByLabel('طول عمر (سال)')).toHaveValue('90')
  await page.getByRole('button', { name: 'ساخت پروفایل' }).click()
  await expect(page.getByRole('heading', { name: 'هفته‌های زندگی' })).toBeVisible()
}

export async function createProfile(page: Page, name = 'آرمان') {
  await expect(page.getByRole('heading', { name: 'نام و تصویر پروفایل' })).toBeVisible()
  await page.getByRole('textbox', { name: 'نام' }).fill(name)
  await page.getByRole('button', { name: 'ادامه' }).click()
  await page.getByRole('textbox', { name: 'تاریخ تولد' }).fill('۱۴۰۳/۰۱/۰۱')
  await page.getByRole('button', { name: 'ادامه' }).click()
  await expect(page.getByRole('textbox', { name: 'طول عمر (سال)' })).toHaveValue('90')
  await page.getByRole('button', { name: 'ساخت پروفایل' }).click()
  await expect(page).toHaveURL('/')
}

export async function goToFirstLifeDay(page: Page) {
  await finishPersianOnboarding(page)
  await page.getByRole('button', { name: /سال ۱ زندگی، هفتهٔ ۱/ }).click()
  await expect(page).toHaveURL(/\/month\/1\/1$/)
  await page.getByRole('link', { name: /۱ فروردین ۱۴۰۳/ }).click()
  await expect(page).toHaveURL(/\/day\/2024-03-20$/)
}
