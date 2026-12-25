import { describe, expect, it } from 'vitest'

import { fitRect, MARGIN, MIN_SIZE, resizeRect } from './rect'

const viewport = { width: 1200, height: 800 }
const rect = { x: 400, y: 200, width: 300, height: 400 }

describe('fitRect', () => {
  it('keeps a rect that is already inside', () => {
    expect(fitRect(rect, viewport)).toEqual(rect)
  })

  it('moves a rect back inside and shrinks it when the window is smaller', () => {
    expect(fitRect({ ...rect, x: 5000, y: -50 }, viewport)).toMatchObject({ x: 892, y: MARGIN })
    expect(fitRect(rect, { width: 200, height: 300 })).toEqual({
      x: MARGIN,
      y: MARGIN,
      width: 184,
      height: 284,
    })
  })
})

describe('resizeRect', () => {
  it.each([
    [{ x: 'left' }, { x: 350, y: 200, width: 350, height: 400 }],
    [{ x: 'right' }, { x: 400, y: 200, width: 250, height: 400 }],
    [{ y: 'top' }, { x: 400, y: 150, width: 300, height: 450 }],
    [{ y: 'bottom' }, { x: 400, y: 200, width: 300, height: 350 }],
    [
      { x: 'left', y: 'top' },
      { x: 350, y: 150, width: 350, height: 450 },
    ],
  ] as const)('moves only the dragged edges: %o', (edges, expected) => {
    expect(resizeRect(rect, edges, { x: -50, y: -50 }, viewport)).toEqual(expected)
  })

  it('keeps the opposite edge in place at the minimum size', () => {
    const next = resizeRect(rect, { x: 'left', y: 'top' }, { x: 900, y: 900 }, viewport)

    expect(next).toMatchObject(MIN_SIZE)
    expect(next.x + next.width).toBe(700)
    expect(next.y + next.height).toBe(600)
  })

  it('stops at the edge of the window', () => {
    const next = resizeRect(rect, { x: 'right', y: 'top' }, { x: 9000, y: -9000 }, viewport)

    expect(next.x + next.width).toBe(viewport.width - MARGIN)
    expect(next.y).toBe(MARGIN)
  })
})
