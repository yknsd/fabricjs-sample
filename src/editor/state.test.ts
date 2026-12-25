import { describe, expect, it } from 'vitest'

import { parseState } from './state'

describe('parseState', () => {
  it('reads a serialized state', () => {
    const state = { filter: 'sepia', objects: [{ type: 'Path' }] }

    expect(parseState(JSON.stringify(state))).toEqual(state)
  })

  it.each(['{', '{}', '{"filter":"unknown","objects":[]}', '{"filter":"none"}'])(
    'rejects %s',
    (serialized) => {
      expect(() => parseState(serialized)).toThrow()
    },
  )
})
