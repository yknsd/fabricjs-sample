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

  it('shows the panel for the tool or the selection', () => {
    const store = useEditorStore()
    expect(store.panel).toBeNull()

    store.syncSelection({ kind: 'stroke', style: { type: 'crayon', color: '#000000', width: 3 } })
    expect(store.panel).toBe('draw')
    expect(store.brush).toEqual({ type: 'crayon', color: '#000000', width: 3 })

    store.syncSelection({ kind: 'multiple' })
    expect(store.panel).toBe('multiple')

    store.syncSelection(null)
    expect(store.panel).toBeNull()

    store.tool = 'filter'
    expect(store.panel).toBe('filter')
  })

  it('resets image state but keeps style settings for a new image', () => {
    const store = useEditorStore()
    store.tool = 'draw'
    store.filter = 'sepia'
    store.canUndo = true
    store.updateBrush({ width: 24 })

    store.resetForNewImage()

    expect(store).toMatchObject({ tool: 'select', filter: 'none', canUndo: false, panel: null })
    expect(store.brush.width).toBe(24)
  })
})
