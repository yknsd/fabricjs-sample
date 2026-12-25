import { readFile } from 'node:fs/promises'

import { expect, test, type Page } from '@playwright/test'

const WIDTH = 1201
const HEIGHT = 599

interface ExportedObject {
  type: string
  text?: string
  textAlign?: string
  fontWeight?: string
  brushType?: string
  brushColor?: string
  clipPath?: object
  left: number
  filters?: { type: string }[]
}

const canvas = (page: Page) => page.locator('canvas.upper-canvas')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function createImage(page: Page) {
  const base64 = await page.evaluate(
    ([width, height]) => {
      const element = document.createElement('canvas')
      element.width = width
      element.height = height
      const context = element.getContext('2d')
      if (!context) throw new Error('2D context is unavailable')
      context.fillStyle = '#3366cc'
      context.fillRect(0, 0, width, height)
      return element.toDataURL('image/png').split(',')[1] ?? ''
    },
    [WIDTH, HEIGHT] as const,
  )
  return Buffer.from(base64, 'base64')
}

async function exportAs(page: Page, format: string) {
  await button(page, 'Export').click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: format }).click()
  const download = await downloading
  // メニューが閉じるまで、キャンバスとショートカットは操作を受け付けない
  await expect(page.getByRole('menu')).toBeHidden()
  return { name: download.suggestedFilename(), content: await readFile(await download.path()) }
}

async function exportedObjects(page: Page) {
  const { content } = await exportAs(page, 'JSON')
  return (JSON.parse(content.toString()) as { objects: ExportedObject[] }).objects
}

async function addText(page: Page, text: string, position: { x: number; y: number }) {
  await button(page, 'Text').click()
  await canvas(page).click({ position })
  await page.keyboard.type(text)
}

async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 5 })
  await page.mouse.up()
}

function savedState(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open('fabricjs-sample')
        opening.onerror = () => {
          reject(new Error('Failed to open the database'))
        }
        opening.onsuccess = () => {
          const database = opening.result
          const reading = database.transaction('draft').objectStore('draft').get('state')
          reading.onsuccess = () => {
            database.close()
            resolve(String(reading.result))
          }
        }
      }),
  )
}

let pageErrors: string[]

test.beforeEach(async ({ page }) => {
  pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) pageErrors.push(message.text())
  })
  await page.goto('/')
  await page.getByLabel('Image file').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: await createImage(page),
  })
  await expect(canvas(page)).toBeVisible()
})

test.afterEach(() => {
  expect(pageErrors).toEqual([])
})

test('exports PNG at the source resolution regardless of zoom', async ({ page }) => {
  await button(page, 'Zoom in').click()
  const { name, content } = await exportAs(page, 'PNG')

  expect(name).toBe('photo.png')
  // PNG の IHDR から幅と高さを読む
  expect(content.readUInt32BE(16)).toBe(WIDTH)
  expect(content.readUInt32BE(20)).toBe(HEIGHT)
})

test('exports JPEG and SVG', async ({ page }) => {
  const jpeg = await exportAs(page, 'JPEG')
  expect(jpeg.name).toBe('photo.jpg')
  expect(jpeg.content.subarray(0, 2).toString('hex')).toBe('ffd8')

  const svg = await exportAs(page, 'SVG')
  expect(svg.content.toString()).toContain(`width="${String(WIDTH)}"`)
})

test('applies a filter and undoes it', async ({ page }) => {
  await button(page, 'Filter').click()
  await page.getByText('sepia').click()
  expect((await exportedObjects(page))[0]?.filters).toMatchObject([{ type: 'Sepia' }])

  await button(page, 'Undo').click()
  await expect(page.getByRole('radio', { name: 'none' })).toBeChecked()
  expect((await exportedObjects(page))[0]?.filters).toEqual([])
})

test('adds styled text', async ({ page }) => {
  await addText(page, 'Hello', { x: 300, y: 300 })
  await button(page, 'Bold').click()
  await button(page, 'Align right').click()
  await expect(button(page, 'Align right')).toHaveAttribute('aria-pressed', 'true')

  const objects = await exportedObjects(page)
  expect(objects).toHaveLength(2)
  expect(objects[1]).toMatchObject({ text: 'Hello', fontWeight: 'bold', textAlign: 'right' })
})

test('returns to the select tool after editing text', async ({ page }) => {
  await addText(page, 'Hello', { x: 300, y: 300 })
  await canvas(page).click({ position: { x: 700, y: 400 } })

  await expect(button(page, 'Select')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('complementary')).toBeHidden()
  expect(await exportedObjects(page)).toHaveLength(2)
})

test('discards an empty text box without a history entry', async ({ page }) => {
  await addText(page, '', { x: 300, y: 300 })
  await page.keyboard.press('Escape')

  await expect(button(page, 'Undo')).toBeDisabled()
  expect(await exportedObjects(page)).toHaveLength(1)
})

test('does not run shortcuts while typing', async ({ page }) => {
  await addText(page, 'vhtdf0', { x: 300, y: 300 })

  expect((await exportedObjects(page))[1]?.text).toBe('vhtdf0')
})

test('shows the style of the selected text', async ({ page }) => {
  await addText(page, 'First', { x: 300, y: 250 })
  await button(page, 'Bold').click()
  await canvas(page).click({ position: { x: 700, y: 450 } })
  await addText(page, 'Second', { x: 700, y: 450 })
  await button(page, 'Bold').click()
  await expect(button(page, 'Bold')).toHaveAttribute('aria-pressed', 'false')
  await canvas(page).click({ position: { x: 500, y: 350 } })

  await canvas(page).click({ position: { x: 300, y: 250 } })
  await expect(button(page, 'Bold')).toHaveAttribute('aria-pressed', 'true')
})

test('undoes and redoes a stroke with the keyboard', async ({ page }) => {
  await page.keyboard.press('d')
  await button(page, 'Blue').click()
  await drag(page, [300, 250], [500, 350])
  expect((await exportedObjects(page))[1]).toMatchObject({
    type: 'BrushStroke',
    brushColor: '#3b82f6',
  })

  await page.keyboard.press('ControlOrMeta+z')
  await expect(button(page, 'Undo')).toBeDisabled()
  expect(await exportedObjects(page)).toHaveLength(1)

  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(button(page, 'Undo')).toBeEnabled()
  expect(await exportedObjects(page)).toHaveLength(2)
})

test('undoes moving an object', async ({ page }) => {
  await addText(page, 'Hello', { x: 300, y: 300 })
  await page.keyboard.press('Escape')
  const before = (await exportedObjects(page))[1]?.left ?? 0

  await drag(page, [300, 300], [400, 300])
  expect((await exportedObjects(page))[1]?.left).toBeGreaterThan(before + 50)

  await button(page, 'Undo').click()
  await expect(button(page, 'Redo')).toBeEnabled()
  expect((await exportedObjects(page))[1]?.left).toBeCloseTo(before)
})

test('groups a slider change into one history entry', async ({ page }) => {
  await addText(page, 'Hello', { x: 300, y: 300 })
  await page.keyboard.press('Escape')
  await page.getByRole('slider', { name: 'Size' }).focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await expect(page.getByText('53', { exact: true })).toBeVisible()

  await button(page, 'Undo').click()
  await expect(button(page, 'Redo')).toBeEnabled()
  await expect(button(page, 'Undo')).toBeEnabled()
  await button(page, 'Undo').click()
  await expect(button(page, 'Undo')).toBeDisabled()
})

test('deletes the selection but never the source image', async ({ page }) => {
  await canvas(page).click({ position: { x: 500, y: 350 } })
  await page.keyboard.press('Delete')
  await addText(page, 'Hello', { x: 300, y: 300 })
  await button(page, 'Delete selection').click()

  const objects = await exportedObjects(page)
  expect(objects.map(({ type }) => type)).toEqual(['Image'])
})

test('zooms, pans and fits to the screen', async ({ page }) => {
  const zoom = page.getByRole('button', { name: /^Fit to screen/ })
  const fitted = (await zoom.textContent()) ?? ''

  await button(page, 'Zoom in').click()
  await expect(zoom).not.toHaveText(fitted)
  await button(page, 'Pan').click()
  await drag(page, [300, 300], [400, 350])
  await page.keyboard.press('0')
  await expect(zoom).toHaveText(fitted)
})

test('restores the draft after a reload', async ({ page }) => {
  await addText(page, 'Hello', { x: 300, y: 300 })
  await page.keyboard.press('Escape')
  await expect.poll(() => savedState(page)).toContain('Hello')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'photo.png' })).toBeVisible()
  await expect(button(page, 'Undo')).toBeEnabled()

  expect((await exportedObjects(page))[1]?.text).toBe('Hello')
})

test('opens a dropped image', async ({ page }) => {
  const data = (await createImage(page)).toString('base64')
  const transfer = await page.evaluateHandle((base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([bytes], 'dropped.png', { type: 'image/png' }))
    return dataTransfer
  }, data)
  await page.dispatchEvent('main', 'dragover', { dataTransfer: transfer })
  await expect(page.getByText('Drop to open')).toBeVisible()
  await page.dispatchEvent('main', 'drop', { dataTransfer: transfer })

  await expect(page.getByRole('heading', { name: 'dropped.png' })).toBeVisible()
})

test('reports a file that is not a readable image', async ({ page }) => {
  await page.getByLabel('Image file').setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not an image'),
  })

  await expect(page.getByRole('alert')).toContainText('could not be read')
})

test('blocks requests to other origins', async ({ page }) => {
  const isBlocked = await page.evaluate(() =>
    fetch('https://example.com/').then(
      () => false,
      () => true,
    ),
  )

  expect(isBlocked).toBe(true)
  expect(pageErrors.splice(0).join()).toContain('connect-src')
})

test('escapes markup in text exported to SVG', async ({ page }) => {
  await addText(page, '</text><script>alert(1)</script>', { x: 300, y: 300 })

  const { content } = await exportAs(page, 'SVG')
  expect(content.toString()).toContain('&lt;script&gt;')
  expect(content.toString()).not.toContain('<script')
})
