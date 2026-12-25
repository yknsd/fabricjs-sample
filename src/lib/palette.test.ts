import { describe, expect, it } from 'vitest'

import { createPalette, MAX_COLUMNS, MAX_ROWS } from './palette'

const names = (columns: number, rows: number) =>
  createPalette(columns, rows).map(({ name }) => name)

describe('createPalette', () => {
  it('fills the given number of columns and rows', () => {
    for (const [columns, rows] of [
      [6, 1],
      [8, 3],
      [MAX_COLUMNS, MAX_ROWS],
    ] as const) {
      expect(createPalette(columns, rows)).toHaveLength(columns * rows)
    }
  })

  it('shows the basic colors first when there is little space', () => {
    expect(names(6, 1)).toEqual(['White', 'Black', 'Red', 'Yellow', 'Green', 'Blue'])
  })

  it('keeps every hue as the panel grows', () => {
    for (let columns = 6; columns < MAX_COLUMNS; columns++) {
      expect(names(columns + 1, 3)).toEqual(expect.arrayContaining(names(columns, 3)))
    }
  })

  it('keeps the original hue in every number of rows', () => {
    for (let rows = 1; rows <= MAX_ROWS; rows++) {
      const colors = createPalette(8, rows).map(({ color }) => color)
      expect(colors).toEqual(expect.arrayContaining(['#ffffff', '#171717', '#ef4444', '#3b82f6']))
    }
  })

  it('returns valid colors without duplicates', () => {
    const palette = createPalette(MAX_COLUMNS, MAX_ROWS)
    for (const { color } of palette) expect(color).toMatch(/^#[0-9a-f]{6}$/)
    expect(new Set(palette.map(({ name }) => name)).size).toBe(palette.length)
    expect(new Set(palette.map(({ color }) => color)).size).toBe(palette.length)
  })
})
