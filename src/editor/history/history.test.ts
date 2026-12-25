import { describe, expect, it } from 'vitest'

import { History } from './history'

describe('History', () => {
  it('moves back and forth between states', () => {
    const history = new History('a')
    history.push('b')
    history.push('c')

    history.undo()
    history.undo()
    expect(history.present).toBe('a')
    expect(history.canUndo).toBe(false)

    history.redo()
    expect(history.present).toBe('b')
    expect(history.canRedo).toBe(true)
  })

  it('ignores a state equal to the present one', () => {
    const history = new History('a')

    expect(history.push('a')).toBe(false)
    expect(history.canUndo).toBe(false)
  })

  it('drops the redo states after a new change', () => {
    const history = new History('a')
    history.push('b')
    history.undo()
    history.push('c')

    expect(history.canRedo).toBe(false)
    expect(history.redo()).toBe(false)
    expect(history.present).toBe('c')
  })

  it('discards the oldest states over the limit', () => {
    const history = new History(0, 2)
    for (const state of [1, 2, 3]) history.push(state)

    while (history.undo());
    expect(history.present).toBe(1)
  })
})
