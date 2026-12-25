<script setup lang="ts">
import { useTemplateRef } from 'vue'

import PropertyPanel from '@/components/PropertyPanel.vue'
import ToolBar from '@/components/ToolBar.vue'
import TopBar from '@/components/TopBar.vue'
import ZoomControls from '@/components/ZoomControls.vue'
import { useImageEditor } from '@/composables/useImageEditor'
import { usePinch } from '@/composables/usePinch'
import { useShortcuts } from '@/composables/useShortcuts'
import type { Size } from '@/editor/geometry'
import { baseName } from '@/editor/image-file'
import type { ExportFormat, Insets, Tool } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'
import { downloadBlob } from '@/utils/download'

const DESKTOP_WIDTH = 1024
const ZOOM_STEP = 1.25

const props = defineProps<{
  source: HTMLCanvasElement
  filename: string
  initialState: string | null
}>()
const emit = defineEmits<{ new: []; open: []; save: [state: string] }>()

const store = useEditorStore()
const stage = useTemplateRef('stage')
const canvas = useTemplateRef('canvas')
const editor = useImageEditor({
  stage,
  canvas,
  // 画像が変わると key で作り直されるため、最初の値だけを使う
  source: props.source,
  initialState: props.initialState,
  getInsets,
  onSave(state) {
    emit('save', state)
  },
})

usePinch(stage, editor)

/** ツールバーや設定パネルと重ならない領域に画像を収める */
function getInsets({ width, height }: Size): Insets {
  if (width >= DESKTOP_WIDTH) return { top: 76, right: 312, bottom: 80, left: 24 }
  return { top: 72, right: 16, bottom: Math.min(360, height * 0.45), left: 16 }
}

async function exportImage(format: ExportFormat) {
  const blob = await editor.value?.export(format)
  const extension = format === 'jpeg' ? 'jpg' : format
  if (blob) downloadBlob(blob, `${baseName(props.filename)}.${extension}`)
}

const undo = () => void editor.value?.undo()
const redo = () => void editor.value?.redo()
const remove = () => editor.value?.removeSelection()
const zoomIn = () => editor.value?.zoomBy(ZOOM_STEP)
const zoomOut = () => editor.value?.zoomBy(1 / ZOOM_STEP)
const fit = () => editor.value?.fit()
const selectTool = (tool: Tool) => () => {
  store.tool = tool
}

useShortcuts({
  v: selectTool('select'),
  h: selectTool('pan'),
  t: selectTool('text'),
  d: selectTool('draw'),
  e: selectTool('erase'),
  f: selectTool('filter'),
  o: () => {
    emit('open')
  },
  'mod+z': undo,
  'mod+shift+z': redo,
  'mod+y': redo,
  delete: remove,
  backspace: remove,
  escape: () => editor.value?.clearSelection(),
  '+': zoomIn,
  '=': zoomIn,
  '-': zoomOut,
  '0': fit,
})
</script>

<template>
  <div class="relative h-full">
    <div ref="stage" class="absolute inset-0 touch-none overflow-hidden">
      <div>
        <canvas ref="canvas" />
      </div>
    </div>

    <TopBar
      class="absolute inset-x-3 top-3"
      :filename="filename"
      @new="$emit('new')"
      @open="$emit('open')"
      @undo="undo"
      @redo="redo"
      @export="exportImage"
    />
    <PropertyPanel
      class="absolute max-lg:inset-x-3 max-lg:bottom-18 max-lg:max-h-[calc(45%-4.5rem)] lg:top-19 lg:right-3 lg:max-h-[calc(100%-10rem)] lg:w-72"
      :source="source"
      @remove="remove"
    />
    <div
      class="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center gap-2 max-sm:justify-between"
    >
      <ToolBar />
      <ZoomControls @zoom-in="zoomIn" @zoom-out="zoomOut" @fit="fit" />
    </div>
  </div>
</template>
