import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { FilterName } from '@/editor/filters'
import type { BrushStyle, TextStyle, Tool } from '@/editor/types'

export const FONT_FAMILIES = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Comic Sans MS']

export const useEditorStore = defineStore('editor', () => {
  const tool = ref<Tool>('filter')
  const filter = ref<FilterName>('none')
  const brush = ref<BrushStyle>({ color: '#42a5f5', width: 10 })
  const textStyle = ref<TextStyle>({
    color: '#b8ea08',
    fontFamily: 'Arial',
    fontSize: 32,
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    align: 'center',
  })
  const hasSelection = ref(false)

  function updateBrush(patch: Partial<BrushStyle>) {
    brush.value = { ...brush.value, ...patch }
  }

  function updateTextStyle(patch: Partial<TextStyle>) {
    textStyle.value = { ...textStyle.value, ...patch }
  }

  /** 画像ごとの状態だけを戻し、色や書式の設定は引き継ぐ */
  function resetForNewImage() {
    tool.value = 'filter'
    filter.value = 'none'
    hasSelection.value = false
  }

  return {
    tool,
    filter,
    brush,
    textStyle,
    hasSelection,
    updateBrush,
    updateTextStyle,
    resetForNewImage,
  }
})
