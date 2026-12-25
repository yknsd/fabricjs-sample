import { readFile } from 'node:fs/promises'

import { expect, test, type Page } from '@playwright/test'

import { brushLabel } from '../src/editor/brush/brushes'
import { BRUSH_TYPES } from '../src/editor/types'

const BRUSHES = BRUSH_TYPES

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
    await page.getByTitle(brushLabel(name), { exact: true }).click()
    const y = 120 + index * 18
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
  await page.getByTitle('crayon', { exact: true }).click()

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

test('shows more colors as the panel grows and remembers its size', async ({ page }) => {
  const panel = page.getByRole('complementary', { name: 'Brush' })
  const colors = panel.getByRole('group', { name: 'Color' }).getByRole('button')
  const box = async () => (await panel.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
  const before = await colors.count()

  const { x, y, height } = await box()
  await drag(page, [x + 5, y + height - 5], [x - 195, y + height + 95])
  const after = await box()
  expect(after.width).toBeGreaterThan(450)
  expect(await colors.count()).toBeGreaterThan(before * 2)
  await button(page, 'Purple').click()

  const width = page.getByRole('separator', { name: 'Resize from left' })
  await width.press('ArrowRight')
  await expect.poll(async () => (await box()).width).toBe(after.width - 32)

  await drag(page, [300, 300], [400, 300])
  await page.reload()
  await button(page, 'Draw').click()
  await expect.poll(async () => (await box()).width).toBe(after.width - 32)

  const bottom = (await box()).y + (await box()).height
  await drag(page, [(await box()).x + 5, bottom - 5], [1200, 100])
  const swatch = await button(page, 'Red').boundingBox()
  const label = await panel.getByText('Size', { exact: true }).boundingBox()
  expect((swatch?.y ?? 0) + (swatch?.height ?? 0)).toBeLessThanOrEqual(label?.y ?? 0)

  await panel.getByRole('heading').dblclick()
  await expect(colors).toHaveCount(before)
})

test('moves the panel over the image and resizes it from every side', async ({ page }) => {
  const panel = page.getByRole('complementary', { name: 'Brush' })
  const box = async () => {
    const { x, y, width, height } = (await panel.boundingBox()) ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }
    return { left: x, top: y, right: x + width, bottom: y + height }
  }
  const initial = await box()

  await drag(page, [initial.left + 150, initial.top + 30], [initial.left - 350, initial.top + 60])
  const moved = await box()
  expect(moved).toEqual({
    left: initial.left - 500,
    top: initial.top + 30,
    right: initial.right - 500,
    bottom: initial.bottom + 30,
  })

  const { left, top, right, bottom } = moved
  const middle = (left + right) / 2
  await drag(page, [middle + 60, top], [middle + 60, top - 40])
  await drag(page, [right, top + 200], [right + 60, top + 200])
  await drag(page, [middle, bottom], [middle, bottom - 50])
  await drag(page, [left, top + 200], [left - 30, top + 200])
  expect(await box()).toEqual({
    left: left - 30,
    top: top - 40,
    right: right + 60,
    bottom: bottom - 50,
  })

  await drag(page, [right + 58, bottom - 52], [right + 98, bottom - 12])
  await drag(page, [left - 28, top - 38], [left + 12, top + 2])
  const resized = { left: left + 10, top, right: right + 100, bottom: bottom - 10 }
  expect(await box()).toEqual(resized)

  // パネルを動かしても、絵には何も描かれない
  await expect(button(page, 'Undo')).toBeDisabled()

  await page.setViewportSize({ width: 1040, height: 640 })
  await expect.poll(async () => (await box()).right).toBeLessThanOrEqual(1040)
  await expect.poll(async () => (await box()).bottom).toBeLessThanOrEqual(640)

  await page.setViewportSize({ width: 1280, height: 720 })
  await panel.getByRole('heading').dblclick()
  await expect.poll(box).toEqual(initial)
})

test('shows the image through the panel only when transparency is allowed', async ({ page }) => {
  const panel = page.getByRole('complementary', { name: 'Brush' })
  const alpha = () =>
    panel.evaluate((element) => {
      const context = document.createElement('canvas').getContext('2d')
      if (!context) return null
      context.fillStyle = getComputedStyle(element).backgroundColor
      context.fillRect(0, 0, 1, 1)
      return Math.round((context.getImageData(0, 0, 1, 1).data[3] / 255) * 100)
    })
  // 指定しないと、テストを実行する端末の設定に左右される
  const devtools = await page.context().newCDPSession(page)
  const setReducedTransparency = (value: 'reduce' | 'no-preference') =>
    devtools.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value }],
    })
  await setReducedTransparency('no-preference')
  expect(await alpha()).toBe(88)

  const box = (await panel.boundingBox()) ?? { x: 0, y: 0 }
  await page.mouse.move(box.x + 150, box.y + 30)
  await page.mouse.down()
  await page.mouse.move(box.x - 200, box.y + 60)
  await expect.poll(alpha).toBe(60)
  await page.mouse.up()
  await expect.poll(alpha).toBe(88)

  await setReducedTransparency('reduce')
  expect(await alpha()).toBe(100)
})
