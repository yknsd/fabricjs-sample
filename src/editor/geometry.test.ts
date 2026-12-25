import { describe, expect, it } from 'vitest'

import { fitScale } from './geometry'

describe('fitScale', () => {
  it('shrinks the longest edge to max', () => {
    expect(fitScale({ width: 4000, height: 1000 }, { max: 800 })).toBe(0.2)
    expect(fitScale({ width: 1000, height: 4000 }, { max: 800 })).toBe(0.2)
  })

  it('enlarges the longest edge to min', () => {
    expect(fitScale({ width: 160, height: 80 }, { min: 320, max: 800 })).toBe(2)
  })

  it('keeps the size when it is already in range', () => {
    expect(fitScale({ width: 500, height: 400 }, { min: 320, max: 800 })).toBe(1)
  })

  it('prefers max when the available space is narrower than min', () => {
    expect(fitScale({ width: 1000, height: 1000 }, { min: 320, max: 200 })).toBe(0.2)
  })
})
