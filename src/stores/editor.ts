import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { BrushStyle, FilterName, Selection, TextStyle, Tool } from '@/editor/types'

export const FONT_FAMILIES = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Comic Sans MS']

export type Panel = 'text' | 'draw' | 'erase' | 'filter' | 'multiple'

export const useEditorStore = defineStore('editor', () => {
  const tool = ref<Tool>('select')
  const filter = ref<FilterName>('none')
  const selectionKind = ref<Selection['kind'] | null>(null)
  const canUndo = ref(false)
  const canRedo = ref(false)
  const zoom = ref(1)
  const brush = ref<BrushStyle>({ type: 'pen', color: '#ef4444', width: 8 })
  const eraserWidth = ref(30)
  const textStyle = ref<TextStyle>({
    color: '#ffffff',
    fontFamily: 'Arial',
    fontSize: 48,
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    align: 'center',
  })

  const panel = computed<Panel | null>(() => {
    if (tool.value === 'draw' || tool.value === 'erase' || tool.value === 'filter')
      return tool.value
    if (tool.value === 'text' || selectionKind.value === 'text') return 'text'
    if (selectionKind.value === 'stroke') return 'draw'
    return selectionKind.value
  })

  function updateBrush(patch: Partial<BrushStyle>) {
    brush.value = { ...brush.value, ...patch }
  }

  function updateTextStyle(patch: Partial<TextStyle>) {
    textStyle.value = { ...textStyle.value, ...patch }
  }

  /** 選択した対象の設定をパネルに表示する */
  function syncSelection(selection: Selection | null) {
    selectionKind.value = selection?.kind ?? null
    if (selection?.kind === 'text') textStyle.value = selection.style
    if (selection?.kind === 'stroke') brush.value = selection.style
  }

  /** 画像ごとの状態だけを戻し、色や書式の設定は引き継ぐ */
  function resetForNewImage() {
    tool.value = 'select'
    filter.value = 'none'
    selectionKind.value = null
    canUndo.value = false
    canRedo.value = false
  }

  return {
    tool,
    filter,
    selectionKind,
    canUndo,
    canRedo,
    zoom,
    brush,
    eraserWidth,
    textStyle,
    panel,
    updateBrush,
    updateTextStyle,
    syncSelection,
    resetForNewImage,
  }
})
