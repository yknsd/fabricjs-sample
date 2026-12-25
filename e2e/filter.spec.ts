import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'

test('offers filters that each look different', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Try a sample' }).click()
  await page.getByRole('button', { name: 'Filter', exact: true }).click()

  const filters = page.getByRole('radiogroup', { name: 'Filter' })
  await expect(filters.locator('img').first()).toBeVisible()
  const sources = await filters
    .locator('img')
    .evaluateAll((images) => images.map((image) => (image as HTMLImageElement).src))
  expect(sources.length).toBeGreaterThan(15)
  expect(new Set(sources).size).toBe(sources.length)

  // 一覧の下の方にあり、スクロールしないと見えない
  await filters.getByText('halftone').click()
  await expect(page.getByRole('radio', { name: 'halftone' })).toBeChecked()

  await page.getByRole('button', { name: 'Export' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'JSON' }).click()
  const content = await readFile(await (await downloading).path(), 'utf8')
  const { objects } = JSON.parse(content) as { objects: { filters?: { type: string }[] }[] }
  expect(objects[0]?.filters).toMatchObject([{ type: 'Halftone' }])
})
