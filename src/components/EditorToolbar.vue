<script setup lang="ts">
import { Blend, Download, Pencil, Trash2, Type } from '@lucide/vue'

import ToggleButton from '@/components/ToggleButton.vue'
import { TOOLS } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'

defineEmits<{ remove: [] }>()

const store = useEditorStore()
const tools = {
  filter: { label: 'Filter', icon: Blend },
  text: { label: 'Text', icon: Type },
  draw: { label: 'Draw', icon: Pencil },
  export: { label: 'Export', icon: Download },
}
</script>

<template>
  <div class="flex justify-between" role="toolbar" aria-label="Tools">
    <ToggleButton
      v-for="tool in TOOLS"
      :key="tool"
      :label="tools[tool].label"
      :pressed="store.tool === tool"
      @click="store.tool = tool"
    >
      <component :is="tools[tool].icon" :size="18" aria-hidden="true" />
    </ToggleButton>
    <button
      type="button"
      class="flex size-10 items-center justify-center rounded-lg text-red-700 hover:bg-red-50 disabled:opacity-30"
      aria-label="Delete selection"
      title="Delete selection"
      :disabled="!store.hasSelection"
      @click="$emit('remove')"
    >
      <Trash2 :size="18" aria-hidden="true" />
    </button>
  </div>
</template>
