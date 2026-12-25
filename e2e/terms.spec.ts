import { expect, test } from '@playwright/test'

test('links to the terms from the start screen and back', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Terms of Use' }).click()
  await expect(page.getByRole('heading', { name: 'Terms of Use' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '利用規約' })).toBeAttached()

  await page.getByRole('link', { name: 'Back to the editor' }).click()
  await expect(page.getByRole('button', { name: 'Choose image' })).toBeVisible()
})
