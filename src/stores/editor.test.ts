import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useEditorStore } from './editor'

describe('useEditorStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('changes only the given text style properties', () => {
    const store = useEditorStore()
    const before = store.textStyle

    store.updateTextStyle({ bold: true })

    expect(store.textStyle).toEqual({ ...before, bold: true })
  })

  it('resets image state but keeps style settings for a new image', () => {
    const store = useEditorStore()
    store.tool = 'draw'
    store.filter = 'sepia'
    store.hasSelection = true
    store.updateBrush({ width: 24 })

    store.resetForNewImage()

    expect(store).toMatchObject({ tool: 'filter', filter: 'none', hasSelection: false })
    expect(store.brush.width).toBe(24)
  })
})
