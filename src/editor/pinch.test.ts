import { describe, expect, it } from 'vitest'

import { measurePinch } from './pinch'

describe('measurePinch', () => {
  it('returns the midpoint relative to the origin and the distance', () => {
    const a = { clientX: 110, clientY: 220 }
    const b = { clientX: 140, clientY: 260 }

    expect(measurePinch(a, b, { left: 10, top: 20 })).toEqual({ x: 115, y: 220, distance: 50 })
  })

  it('never returns a distance of zero', () => {
    const point = { clientX: 5, clientY: 5 }

    expect(measurePinch(point, point, { left: 0, top: 0 }).distance).toBe(1)
  })
})
