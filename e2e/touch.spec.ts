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
