<script setup lang="ts">
import { Trash2 } from '@lucide/vue'

import DrawPanel from '@/components/DrawPanel.vue'
import EraserPanel from '@/components/EraserPanel.vue'
import FilterPanel from '@/components/FilterPanel.vue'
import TextPanel from '@/components/TextPanel.vue'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '@/stores/editor'

defineProps<{ source: HTMLCanvasElement }>()
defineEmits<{ remove: [] }>()

const store = useEditorStore()
const titles = {
  text: 'Text',
  draw: 'Brush',
  erase: 'Eraser',
  filter: 'Filter',
  multiple: 'Selection',
}
</script>

<template>
  <aside
    v-if="store.panel"
    class="bg-card pointer-events-auto space-y-4 overflow-y-auto rounded-xl border p-4 text-sm shadow-sm"
    :aria-label="titles[store.panel]"
  >
    <div class="flex h-7 items-center justify-between">
      <h2 class="font-medium">{{ titles[store.panel] }}</h2>
      <Button
        v-if="store.selectionKind"
        variant="destructive"
        size="icon-sm"
        class="pointer-coarse:size-9"
        aria-label="Delete selection"
        title="Delete selection"
        @click="$emit('remove')"
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
    <TextPanel v-if="store.panel === 'text'" />
    <DrawPanel v-else-if="store.panel === 'draw'" />
    <EraserPanel v-else-if="store.panel === 'erase'" />
    <FilterPanel v-else-if="store.panel === 'filter'" :source="source" />
    <p v-else class="text-muted-foreground">Drag to move, or use the handles to resize.</p>
  </aside>
</template>
