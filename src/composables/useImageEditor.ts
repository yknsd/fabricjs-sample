import { storeToRefs } from 'pinia'
import { onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'

import { ImageEditor } from '@/editor/ImageEditor'
import { useEditorStore } from '@/stores/editor'

interface Options {
  canvas: Readonly<ShallowRef<HTMLCanvasElement | null>>
  source: HTMLCanvasElement
  maxDisplayEdge: () => number
}

/** ストアの状態を ImageEditor に反映し、選択の変化をストアに戻す */
export function useImageEditor({ canvas, source, maxDisplayEdge }: Options) {
  const store = useEditorStore()
  const { tool, filter, brush, textStyle } = storeToRefs(store)
  // Fabric のオブジェクトを Proxy で包むと、同一性の比較や描画の性能に影響する
  const editor = shallowRef<ImageEditor | null>(null)

  onMounted(() => {
    if (!canvas.value) return
    editor.value = new ImageEditor(canvas.value, {
      source,
      maxDisplayEdge: maxDisplayEdge(),
      textStyle: textStyle.value,
      onSelectionChange(selection) {
        store.hasSelection = selection !== null
        if (selection?.textStyle) store.textStyle = selection.textStyle
      },
    })
    editor.value.setBrush(brush.value)
  })

  watch(tool, (value) => editor.value?.setTool(value))
  watch(filter, (value) => editor.value?.setFilter(value))
  watch(brush, (value) => editor.value?.setBrush(value))
  // 選択を切り替える前に、変更した書式を元のテキストへ反映する
  watch(textStyle, (value) => editor.value?.setTextStyle(value), { flush: 'sync' })

  onBeforeUnmount(() => {
    void editor.value?.dispose()
    editor.value = null
  })

  return editor
}
