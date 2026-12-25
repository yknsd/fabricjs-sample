<script setup lang="ts">
import { useTemplateRef } from 'vue'

import DrawPanel from '@/components/DrawPanel.vue'
import EditorToolbar from '@/components/EditorToolbar.vue'
import ExportPanel from '@/components/ExportPanel.vue'
import FilterPanel from '@/components/FilterPanel.vue'
import TextPanel from '@/components/TextPanel.vue'
import { useImageEditor } from '@/composables/useImageEditor'
import type { ExportFormat } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'
import { downloadBlob } from '@/utils/download'

const MAX_DISPLAY_EDGE = 800

const props = defineProps<{ source: HTMLCanvasElement; name: string }>()

const store = useEditorStore()
const stage = useTemplateRef('stage')
const canvas = useTemplateRef('canvas')
const editor = useImageEditor({
  canvas,
  // 画像が変わると key で作り直されるため、最初の値だけを使う
  source: props.source,
  maxDisplayEdge: () => Math.min(MAX_DISPLAY_EDGE, stage.value?.clientWidth ?? MAX_DISPLAY_EDGE),
})

async function exportImage(format: ExportFormat) {
  const blob = await editor.value?.export(format)
  if (blob) downloadBlob(blob, `${props.name}.${format === 'jpeg' ? 'jpg' : format}`)
}
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
    <div ref="stage" class="flex justify-center">
      <div>
        <canvas ref="canvas" />
      </div>
    </div>
    <aside class="space-y-4 self-start rounded-xl border border-neutral-200 bg-white p-4">
      <EditorToolbar @remove="editor?.removeSelection()" />
      <FilterPanel v-if="store.tool === 'filter'" />
      <TextPanel v-else-if="store.tool === 'text'" />
      <DrawPanel v-else-if="store.tool === 'draw'" />
      <ExportPanel v-else @export="exportImage" />
    </aside>
  </div>
</template>
