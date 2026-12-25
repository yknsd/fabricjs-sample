import { readFile } from 'node:fs/promises'

import { expect, test, type CDPSession, type Page } from '@playwright/test'

test.use({ hasTouch: true, viewport: { width: 1180, height: 820 } })

type Position = [number, number]

const canvas = (page: Page) => page.locator('canvas.upper-canvas')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const zoom = async (page: Page) =>
  Number.parseInt(await page.getByRole('button', { name: 'Fit to screen' }).innerText())

let touch: CDPSession

/** 触れている指の位置を渡す。空にすると、全ての指を離す */
function send(type: 'touchStart' | 'touchMove' | 'touchEnd', ...fingers: Position[]) {
  return touch.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: fingers.map(([x, y], id) => ({ x, y, id })),
  })
}

async function pinchOut() {
  for (let i = 1; i <= 5; i++) await send('touchMove', [400 - i * 20, 400], [500 + i * 20, 400])
}

test.beforeEach(async ({ page }) => {
  touch = await page.context().newCDPSession(page)
  await page.goto('/')
  await button(page, 'Start drawing').tap()
  await expect(canvas(page)).toBeVisible()
})

test('draws with one finger', async ({ page }) => {
  await send('touchStart', [300, 300])
  for (let i = 1; i <= 5; i++) await send('touchMove', [300 + i * 30, 300])
  await expect(button(page, 'Undo')).toBeDisabled()
  await send('touchEnd')

  await expect(button(page, 'Undo')).toBeEnabled()
})

test('zooms with two fingers without leaving a stroke', async ({ page }) => {
  const before = await zoom(page)

  await send('touchStart', [400, 400])
  await send('touchMove', [402, 404])
  await send('touchStart', [400, 400], [500, 400])
  await pinchOut()
  // 1 本ずつ離しても、残った指で線を描かない
  await send('touchEnd', [300, 400])
  await send('touchMove', [300, 500])
  await send('touchEnd')

  await expect.poll(() => zoom(page)).toBeGreaterThan(before * 2)
  await expect(button(page, 'Undo')).toBeDisabled()
})

test('does not erase when the second finger lands', async ({ page }) => {
  await send('touchStart', [300, 400])
  for (let i = 1; i <= 5; i++) await send('touchMove', [300 + i * 40, 400])
  await send('touchEnd')
  await button(page, 'Eraser').tap()

  await send('touchStart', [400, 380])
  await send('touchMove', [400, 420])
  await send('touchStart', [400, 400], [500, 400])
  await pinchOut()
  await send('touchEnd')

  // 消していれば履歴が 2 件になり、1 回では戻りきらない
  await button(page, 'Undo').tap()
  await expect(button(page, 'Undo')).toBeDisabled()
})

test('has buttons large enough for fingers', async ({ page }) => {
  for (const name of ['Select', 'Draw', 'Eraser', 'Zoom in', 'Undo', 'New drawing', 'Export']) {
    const box = await button(page, name).boundingBox()
    expect(box?.height, name).toBeGreaterThanOrEqual(44)
    expect(box?.width, name).toBeGreaterThanOrEqual(44)
  }
})

test('moves the panel with a finger', async ({ page }) => {
  const panel = page.getByRole('complementary', { name: 'Brush' })
  const before = await panel.boundingBox()
  const [x, y] = [(before?.x ?? 0) + 200, (before?.y ?? 0) + 30]

  await send('touchStart', [x, y])
  for (let i = 1; i <= 5; i++) await send('touchMove', [x - i * 60, y + i * 10])
  await send('touchEnd')

  await expect.poll(async () => (await panel.boundingBox())?.x).toBe((before?.x ?? 0) - 300)
  await expect(button(page, 'Undo')).toBeDisabled()
})

/** 筆圧を指定して、ペンを動かす */
function sendPen(
  type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
  [x, y]: Position,
  force = 0,
) {
  return touch.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    force,
    pointerType: 'pen',
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
  })
}

async function exportedStrokes(page: Page) {
  await button(page, 'Export').click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'JSON' }).click()
  const content = await readFile(await (await downloading).path(), 'utf8')
  await expect(page.getByRole('menu')).toBeHidden()
  const { objects } = JSON.parse(content) as {
    objects: { points: number[]; pressures?: number[] }[]
  }
  return objects.slice(1)
}

test('records pen pressure, but not for fingers', async ({ page }) => {
  await sendPen('mousePressed', [300, 300], 0.1)
  for (let i = 1; i <= 5; i++) await sendPen('mouseMoved', [300 + i * 30, 300], 0.1 + i * 0.15)
  await sendPen('mouseReleased', [450, 300])
  await expect(button(page, 'Undo')).toBeEnabled()

  // ペンの直後は、手のひらとの区別のために指では描けない
  await page.waitForTimeout(1600)
  await send('touchStart', [300, 400])
  for (let i = 1; i <= 5; i++) await send('touchMove', [300 + i * 30, 400])
  await send('touchEnd')

  const [byPen, byFinger] = await exportedStrokes(page)
  expect(byPen.pressures).toEqual([0.1, 0.25, 0.4, 0.55, 0.7, 0.85])
  expect(byPen.points).toHaveLength(12)
  expect(byFinger.pressures).toBeUndefined()
})

test('ignores the palm while drawing with a pen', async ({ page }) => {
  const before = await zoom(page)

  // 手のひらが先に触れて動き、ペンで描く間も触れ続ける
  await send('touchStart', [500, 600])
  await send('touchMove', [510, 605])
  await sendPen('mousePressed', [300, 300], 0.5)
  await sendPen('mouseMoved', [350, 300], 0.5)
  await send('touchMove', [520, 620])
  await sendPen('mouseMoved', [400, 300], 0.5)
  await send('touchStart', [520, 620], [560, 640])
  await send('touchMove', [500, 600], [600, 700])
  await sendPen('mouseMoved', [450, 300], 0.5)
  await sendPen('mouseReleased', [450, 300])
  await send('touchEnd')
  // 続けて描くために、ペンより先に手のひらを置く
  await send('touchStart', [500, 600])
  await send('touchMove', [530, 610])
  await send('touchEnd')

  expect(await zoom(page)).toBe(before)
  const strokes = await exportedStrokes(page)
  expect(strokes).toHaveLength(1)
  expect(strokes[0]?.points).toHaveLength(8)
})
