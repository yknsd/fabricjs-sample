import { readFile } from 'node:fs/promises'

import { expect, test, type Page } from '@playwright/test'

const WIDTH = 1200
const HEIGHT = 600

interface ExportedObject {
  type: string
  text?: string
  textAlign?: string
  fontWeight?: string
  stroke?: string
  filters?: { type: string }[]
}

async function createImage(page: Page) {
  const base64 = await page.evaluate(
    ([width, height]) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('2D context is unavailable')
      context.fillStyle = '#3366cc'
      context.fillRect(0, 0, width, height)
      return canvas.toDataURL('image/png').split(',')[1] ?? ''
    },
    [WIDTH, HEIGHT] as const,
  )
  return Buffer.from(base64, 'base64')
}

async function exportAs(page: Page, format: string) {
  await page.getByRole('button', { name: 'Export' }).first().click()
  await page.getByRole('radio', { name: format }).check()
  const downloading = page.waitForEvent('download')
  await page.locator('form').getByRole('button', { name: 'Export' }).click()
  const download = await downloading
  return { name: download.suggestedFilename(), content: await readFile(await download.path()) }
}

async function exportedObjects(page: Page) {
  const { content } = await exportAs(page, 'JSON')
  return (JSON.parse(content.toString()) as { objects: ExportedObject[] }).objects
}

async function addText(page: Page, text: string, position: { x: number; y: number }) {
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await page.locator('canvas.upper-canvas').click({ position })
  await page.keyboard.type(text)
}

let pageErrors: Error[]

test.beforeEach(async ({ page }) => {
  pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error))
  await page.goto('/')
  await page.getByLabel('Image file').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: await createImage(page),
  })
  await expect(page.locator('canvas.upper-canvas')).toBeVisible()
})

test.afterEach(() => {
  expect(pageErrors).toEqual([])
})

test('exports PNG at the source resolution', async ({ page }) => {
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
  expect(svg.content.toString()).toContain('<svg')
})

test('applies the selected filter and clears it', async ({ page }) => {
  await page.getByText('sepia').click()
  expect((await exportedObjects(page))[0]?.filters).toMatchObject([{ type: 'Sepia' }])

  await page.getByRole('button', { name: 'Filter' }).click()
  await page.getByText('none').click()
  expect((await exportedObjects(page))[0]?.filters).toEqual([])
})

test('adds styled text', async ({ page }) => {
  await addText(page, 'Hello', { x: 200, y: 150 })
  await page.getByRole('button', { name: 'Bold' }).click()
  await page.getByRole('button', { name: 'Align right' }).click()
  await expect(page.getByRole('button', { name: 'Align right' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  const objects = await exportedObjects(page)
  expect(objects).toHaveLength(2)
  expect(objects[1]).toMatchObject({ text: 'Hello', fontWeight: 'bold', textAlign: 'right' })
})

test('finishes editing without adding another text box', async ({ page }) => {
  await addText(page, 'Hello', { x: 200, y: 150 })
  await page.locator('canvas.upper-canvas').click({ position: { x: 600, y: 300 } })

  expect(await exportedObjects(page)).toHaveLength(2)
})

test('discards an empty text box', async ({ page }) => {
  await addText(page, '', { x: 200, y: 150 })

  expect(await exportedObjects(page)).toHaveLength(1)
})

test('shows the style of the selected text', async ({ page }) => {
  await addText(page, 'First', { x: 200, y: 100 })
  await page.getByRole('button', { name: 'Bold' }).click()
  await page.locator('canvas.upper-canvas').click({ position: { x: 700, y: 350 } })
  await page.getByRole('button', { name: 'Bold' }).click()
  await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'false')

  await page.locator('canvas.upper-canvas').click({ position: { x: 200, y: 100 } })
  await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
})

test('draws a stroke with the brush color', async ({ page }) => {
  await page.getByRole('button', { name: 'Draw' }).click()
  await page.getByLabel('Color').fill('#ff0000')
  const box = await page.locator('canvas.upper-canvas').boundingBox()
  if (!box) throw new Error('The canvas is not visible')
  await page.mouse.move(box.x + 100, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + 300, box.y + 200, { steps: 5 })
  await page.mouse.up()

  const objects = await exportedObjects(page)
  expect(objects[1]).toMatchObject({ type: 'Path', stroke: '#ff0000' })
})

test('deletes the selection but never the source image', async ({ page }) => {
  const remove = page.getByRole('button', { name: 'Delete selection' })
  await page.locator('canvas.upper-canvas').click({ position: { x: 400, y: 200 } })
  await expect(remove).toBeDisabled()

  await addText(page, 'Hello', { x: 200, y: 150 })
  await remove.click()

  const objects = await exportedObjects(page)
  expect(objects.map(({ type }) => type)).toEqual(['Image'])
})

test('reports a file that is not a readable image', async ({ page }) => {
  await page.getByLabel('Image file').setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not an image'),
  })

  await expect(page.getByRole('alert')).toContainText('could not be read')
})
