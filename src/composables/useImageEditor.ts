import { useResizeObserver } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'

import type { Size } from '@/editor/geometry'
import { ImageEditor } from '@/editor/ImageEditor'
import type { Insets } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'

interface Options {
  stage: Readonly<ShallowRef<HTMLElement | null>>
  canvas: Readonly<ShallowRef<HTMLCanvasElement | null>>
  source: HTMLCanvasElement
  initialState: string | null
  getInsets: (viewport: Size) => Insets
  onSave: (state: string) => void
}

/** ストアの状態を ImageEditor に反映し、キャンバス側の変化をストアに戻す */
export function useImageEditor(options: Options) {
  const { stage, canvas, source, initialState, getInsets, onSave } = options
  const store = useEditorStore()
  const { tool, filter, brush, eraserWidth, textStyle } = storeToRefs(store)
  // Fabric のオブジェクトを Proxy で包むと、同一性の比較や描画の性能に影響する
  const editor = shallowRef<ImageEditor | null>(null)

  function measure(element: HTMLElement): Size {
    return { width: element.clientWidth, height: element.clientHeight }
  }

  onMounted(async () => {
    if (!stage.value || !canvas.value) return
    const viewport = measure(stage.value)
    const instance = new ImageEditor(canvas.value, {
      source,
      viewport,
      insets: getInsets(viewport),
      textStyle: textStyle.value,
      brush: brush.value,
      eraserWidth: eraserWidth.value,
      onSelectionChange: store.syncSelection,
      onToolChange(value) {
        store.tool = value
      },
      onZoomChange(value) {
        store.zoom = value
      },
      onHistoryChange(state) {
        store.canUndo = state.canUndo
        store.canRedo = state.canRedo
        store.filter = state.filter
        onSave(state.serialized)
      },
    })
    // 画像を開く前に選んだツールを引き継ぐ
    instance.setTool(tool.value)
    editor.value = instance
    if (initialState) await instance.restore(initialState)
  })

  useResizeObserver(stage, () => {
    if (!stage.value) return
    const viewport = measure(stage.value)
    editor.value?.resize(viewport, getInsets(viewport))
  })

  watch(tool, (value) => editor.value?.setTool(value))
  watch(filter, (value) => editor.value?.setFilter(value))
  watch(eraserWidth, (value) => editor.value?.setEraserWidth(value))
  // 選択を切り替える前に、変更した設定を元の対象へ反映する
  watch(brush, (value) => editor.value?.setBrush(value), { flush: 'sync' })
  watch(textStyle, (value) => editor.value?.setTextStyle(value), { flush: 'sync' })

  onBeforeUnmount(() => {
    void editor.value?.dispose()
    editor.value = null
  })

  return editor
}
