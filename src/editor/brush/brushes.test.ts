import { describe, expect, it } from 'vitest'

import { renderStroke, strokeReach, type StrokeShape } from './brushes'
import { BRUSH_TYPES } from '../types'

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
    const pressed = renderStroke({ ...shape, pressures: [1, 1, 1, 1] })
    for (const { d, strokeWidth = 0 } of [...renderStroke(shape), ...pressed]) {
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
  it.each(['spray', 'confetti', 'star'] as const)('varies %s with the seed', (type) => {
    expect(renderStroke({ ...line, type })).not.toEqual(renderStroke({ ...line, type, seed: 2 }))
  })

  it('does not move grains already drawn when the line gets longer', () => {
    const spray = { ...line, type: 'spray' } as const
    const grains = (shape: StrokeShape) => renderStroke(shape)[0]?.d ?? ''
    const before = grains(spray)
    const after = grains({ ...spray, points: [...line.points, 300, 90] })

    expect(before).not.toBe('')
    expect(after.startsWith(before)).toBe(true)
  })

  it('makes both ends of a G pen line thinner than the middle', () => {
    const [layer] = renderStroke({ ...line, type: 'g-pen', points: [0, 0, 20, 0, 40, 0, 60, 0] })
    const radii = [...layer.d.matchAll(/a([\d.]+) /g)].map(([, radius]) => Number(radius))
    const middle = Math.max(...radii)

    expect(radii[0]).toBeLessThan(middle / 3)
    expect(radii.at(-1)).toBeLessThan(middle / 3)
  })

  it.each(['pencil', 'soft-pencil', 'crayon', 'screentone'] as const)(
    'keeps the texture of %s aligned between separate strokes',
    (type) => {
      const dots = (points: number[]) =>
        new Set(
          renderStroke({ ...line, type, points })
            .at(-1)
            ?.d.match(/M[^ha]+/g),
        )
      const first = dots([0, 0, 100, 0])
      const second = dots([50, 0, 150, 0])
      const shared = [...second].filter((dot) => first.has(dot))

      expect(shared.length).toBeGreaterThan(second.size * 0.4)
    },
  )

  it.each(['g-pen', 'brush'] as const)('makes %s thicker where the pen is pressed', (type) => {
    const [layer] = renderStroke({
      ...line,
      type,
      points: [0, 0, 30, 0, 60, 0, 90, 0],
      pressures: [0.1, 0.1, 0.9, 0.9],
    })
    const radii = [...layer.d.matchAll(/a([\d.]+) /g)].map(([, radius]) => Number(radius))

    expect(radii.at(-1)).toBeGreaterThan((radii[0] ?? 0) * 2)
  })

  it.each(['pencil', 'soft-pencil', 'crayon'] as const)(
    'makes %s darker with more pressure',
    (type) => {
      const grains = (pressure: number) => {
        const pressures = [pressure, pressure, pressure, pressure]
        return renderStroke({ ...line, type, pressures }).at(-1)?.d.length ?? 0
      }
      expect(grains(0.9)).toBeGreaterThan(grains(0.2) * 1.5)
      expect(grains(0.2)).toBeGreaterThan(0)
    },
  )
})
