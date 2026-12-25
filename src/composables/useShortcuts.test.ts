import { describe, expect, it } from 'vitest'

import { toShortcutKey } from './useShortcuts'

const press = (key: string, modifiers: Partial<KeyboardEvent> = {}) =>
  toShortcutKey({
    key,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    ...modifiers,
  } as KeyboardEvent)

describe('toShortcutKey', () => {
  it('treats Command and Ctrl as the same modifier', () => {
    expect(press('z', { metaKey: true })).toBe('mod+z')
    expect(press('z', { ctrlKey: true })).toBe('mod+z')
  })

  it('includes Shift only together with a modifier', () => {
    expect(press('Z', { metaKey: true, shiftKey: true })).toBe('mod+shift+z')
    expect(press('+', { shiftKey: true })).toBe('+')
  })
})
