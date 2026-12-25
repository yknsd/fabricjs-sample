<script setup lang="ts">
import { useTemplateRef } from 'vue'

import PropertyPanel from '@/components/PropertyPanel.vue'
import ToolBar from '@/components/ToolBar.vue'
import TopBar from '@/components/TopBar.vue'
import ZoomControls from '@/components/ZoomControls.vue'
import { useImageEditor } from '@/composables/useImageEditor'
import { usePanelRect } from '@/composables/usePanelRect'
import { usePointers } from '@/composables/usePointers'
import { useShortcuts } from '@/composables/useShortcuts'
import type { Size } from '@/editor/geometry'
import { baseName } from '@/editor/image/image-file'
import type { ExportFormat, Insets, Tool } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'
import { downloadBlob } from '@/utils/download'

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
const { rect: panelRect, dock } = usePanelRect()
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

usePointers(stage, editor)

/** ツールバーと、端に寄せた設定パネルに重ならない領域に画像を収める */
function getInsets({ width, height }: Size): Insets {
  const margin = width >= 640 ? 24 : 16
  const insets = { top: 76, right: margin, bottom: 80, left: margin }
  // 広げたパネルのために絵が小さくなりすぎるときは、重なりを許す
  const side = Math.min(panelRect.value.width + margin, width * 0.4)
  if (dock.value === 'right') insets.right = side
  if (dock.value === 'left') insets.left = side
  if (dock.value === 'bottom') {
    insets.bottom = Math.min(panelRect.value.height + 88, height * 0.55)
  }
  return insets
}

function updateInsets() {
  if (!stage.value) return
  const viewport = { width: stage.value.clientWidth, height: stage.value.clientHeight }
  editor.value?.resize(viewport, getInsets(viewport))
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
    <div
      class="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center gap-2 max-sm:justify-between"
    >
      <ToolBar />
      <ZoomControls @zoom-in="zoomIn" @zoom-out="zoomOut" @fit="fit" />
    </div>
    <PropertyPanel :source="source" @remove="remove" @moved="updateInsets" />
  </div>
</template>
