import { readFile } from 'node:fs/promises'

import { expect, test, type Page } from '@playwright/test'

const BRUSHES = ['pen', 'brush', 'marker', 'crayon', 'spray', 'rainbow', 'star', 'heart']

const canvas = (page: Page) => page.locator('canvas.upper-canvas')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 8 })
  await page.mouse.up()
}

async function exportAs(page: Page, format: string) {
  await button(page, 'Export').click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: format }).click()
  const content = await readFile(await (await downloading).path())
  await expect(page.getByRole('menu')).toBeHidden()
  return content.toString()
}

async function exportedStrokes(page: Page) {
  const { objects } = JSON.parse(await exportAs(page, 'JSON')) as {
    objects: { type: string; brushType: string; clipPath?: object }[]
  }
  return objects.slice(1)
}

/** 画面の 1 点が白紙のままかを調べる */
function isBlank(page: Page, [x, y]: [number, number]) {
  return page.evaluate(
    ([x, y]) => {
      const element = document.querySelector<HTMLCanvasElement>('canvas.lower-canvas')
      const scale = window.devicePixelRatio
      const data = element?.getContext('2d')?.getImageData(x * scale, y * scale, 1, 1).data
      return data?.slice(0, 3).every((value) => value === 255)
    },
    [x, y] as const,
  )
}

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) problems.push(message.text())
  })
  await page.goto('/')
  await button(page, 'Start drawing').click()
  await expect(canvas(page)).toBeVisible()
  await expect(button(page, 'Draw')).toHaveAttribute('aria-pressed', 'true')
})

test.afterEach(() => {
  expect(problems).toEqual([])
})

test('draws with every brush and restores the drawing', async ({ page }) => {
  for (const [index, name] of BRUSHES.entries()) {
    await page.getByText(name, { exact: true }).click()
    const y = 150 + index * 55
    await drag(page, [200, y], [500, y])
  }
  expect((await exportedStrokes(page)).map(({ brushType }) => brushType)).toEqual(BRUSHES)

  await button(page, 'Undo').click()
  await button(page, 'Redo').click()
  await expect(button(page, 'Redo')).toBeDisabled()
  expect(await exportedStrokes(page)).toHaveLength(BRUSHES.length)
})

test('draws a dot with a single click', async ({ page }) => {
  await canvas(page).click({ position: { x: 300, y: 300 } })

  await expect.poll(() => isBlank(page, [300, 300])).toBe(false)
  expect(await exportedStrokes(page)).toHaveLength(1)
})

test('changes the brush of a selected stroke', async ({ page }) => {
  await drag(page, [250, 300], [500, 300])
  await button(page, 'Select').click()
  await canvas(page).click({ position: { x: 400, y: 300 } })
  await page.getByText('crayon', { exact: true }).click()

  expect((await exportedStrokes(page))[0]?.brushType).toBe('crayon')
})

test('erases part of a stroke and undoes it', async ({ page }) => {
  await drag(page, [250, 300], [550, 300])
  await expect.poll(() => isBlank(page, [400, 300])).toBe(false)

  await button(page, 'Eraser').click()
  await drag(page, [400, 200], [400, 400])
  await expect.poll(() => isBlank(page, [400, 300])).toBe(true)
  expect(await isBlank(page, [300, 300])).toBe(false)

  await button(page, 'Undo').click()
  await expect.poll(() => isBlank(page, [400, 300])).toBe(false)

  await button(page, 'Redo').click()
  await expect.poll(() => isBlank(page, [400, 300])).toBe(true)
  const svg = await exportAs(page, 'SVG')
  expect(svg.match(/<image/g)).toHaveLength(2)
  expect((await exportedStrokes(page))[0]?.clipPath).toBeDefined()
})

test('removes a stroke that is erased completely', async ({ page }) => {
  await canvas(page).click({ position: { x: 400, y: 300 } })
  await button(page, 'Eraser').click()
  await drag(page, [370, 300], [430, 300])

  await expect.poll(async () => (await exportedStrokes(page)).length).toBe(0)
})

test('asks before replacing a drawing with a new one', async ({ page }) => {
  await drag(page, [250, 300], [500, 300])
  await expect(button(page, 'Undo')).toBeEnabled()

  page.once('dialog', (dialog) => void dialog.dismiss())
  await button(page, 'New drawing').click()
  await expect(button(page, 'Undo')).toBeEnabled()

  page.once('dialog', (dialog) => void dialog.accept())
  await button(page, 'New drawing').click()
  await expect(button(page, 'Undo')).toBeDisabled()
  expect(await exportedStrokes(page)).toHaveLength(0)
})
