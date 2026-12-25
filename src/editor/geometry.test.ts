import { describe, expect, it } from 'vitest'

import { clamp, fitTransform, scaleToEdge } from './geometry'

describe('scaleToEdge', () => {
  it('matches the longest edge', () => {
    expect(scaleToEdge({ width: 4000, height: 1000 }, 1000)).toBe(0.25)
    expect(scaleToEdge({ width: 100, height: 200 }, 1000)).toBe(5)
  })
})

describe('clamp', () => {
  it.each([
    [5, 5],
    [-1, 0],
    [11, 10],
  ])('limits %d to %d', (value, expected) => {
    expect(clamp(value, 0, 10)).toBe(expected)
  })
})

describe('fitTransform', () => {
  const content = { width: 1000, height: 500 }

  it('centers the content in the area left by the insets', () => {
    const insets = { top: 100, right: 300, bottom: 100, left: 100 }

    expect(fitTransform(content, { width: 900, height: 700 }, insets)).toEqual([
      0.5, 0, 0, 0.5, 100, 225,
    ])
  })

  it('stays positive when the insets exceed the viewport', () => {
    const insets = { top: 500, right: 500, bottom: 500, left: 500 }

    expect(fitTransform(content, { width: 300, height: 300 }, insets)[0]).toBeGreaterThan(0)
  })
})
