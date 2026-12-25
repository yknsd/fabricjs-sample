import { describe, expect, it } from 'vitest'

import { renderStroke, strokeReach, type StrokeShape } from './brushes'
import { BRUSH_TYPES } from './types'

const line: StrokeShape = {
  type: 'pen',
  color: '#ff0000',
  width: 10,
  points: [0, 0, 50, 0, 100, 40, 200, 40],
  seed: 1,
}

/** 絶対座標で始まる部分（M と L）の座標を集める */
function anchors(d: string) {
  return [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)])
}

describe.each(BRUSH_TYPES)('renderStroke: %s', (type) => {
  const shape = { ...line, type }

  it('draws a line and a single tap', () => {
    for (const points of [line.points, [10, 10]]) {
      const layers = renderStroke({ ...shape, points })
      expect(layers.length).toBeGreaterThan(0)
      for (const { d } of layers) {
        expect(d).not.toBe('')
        expect(d).not.toMatch(/NaN|Infinity|undefined/)
      }
    }
  })

  it('draws the same shape for the same seed', () => {
    expect(renderStroke(shape)).toEqual(renderStroke(shape))
  })

  it('stays inside its reach', () => {
    const reach = strokeReach(shape)
    for (const { d, strokeWidth = 0 } of renderStroke(shape)) {
      for (const [x = 0, y = 0] of anchors(d)) {
        expect(x - strokeWidth / 2).toBeGreaterThanOrEqual(-reach - 0.1)
        expect(x + strokeWidth / 2).toBeLessThanOrEqual(200 + reach + 0.1)
        expect(y - strokeWidth / 2).toBeGreaterThanOrEqual(-reach - 0.1)
        expect(y + strokeWidth / 2).toBeLessThanOrEqual(40 + reach + 0.1)
      }
    }
  })
})

describe('renderStroke', () => {
  it.each(['crayon', 'spray', 'star'] as const)('varies %s with the seed', (type) => {
    expect(renderStroke({ ...line, type })).not.toEqual(renderStroke({ ...line, type, seed: 2 }))
  })

  it('does not move grains already drawn when the line gets longer', () => {
    const crayon = { ...line, type: 'crayon' } as const
    const grains = (shape: StrokeShape) => renderStroke(shape)[1]?.d ?? ''
    const before = grains(crayon)
    const after = grains({ ...crayon, points: [...line.points, 300, 90] })

    expect(before).not.toBe('')
    expect(after.startsWith(before)).toBe(true)
  })
})
