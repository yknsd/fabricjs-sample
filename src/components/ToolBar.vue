<script setup lang="ts">
import { Blend, Eraser, Hand, MousePointer2, Pencil, Type } from '@lucide/vue'

import FloatingBar from '@/components/FloatingBar.vue'
import IconButton from '@/components/IconButton.vue'
import { TOOLS } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
const tools = {
  select: { label: 'Select', icon: MousePointer2, shortcut: 'V' },
  pan: { label: 'Pan', icon: Hand, shortcut: 'H' },
  text: { label: 'Text', icon: Type, shortcut: 'T' },
  draw: { label: 'Draw', icon: Pencil, shortcut: 'D' },
  erase: { label: 'Eraser', icon: Eraser, shortcut: 'E' },
  filter: { label: 'Filter', icon: Blend, shortcut: 'F' },
}
</script>

<template>
  <FloatingBar role="toolbar" aria-label="Tools">
    <IconButton
      v-for="tool in TOOLS"
      :key="tool"
      v-bind="tools[tool]"
      side="top"
      :pressed="store.tool === tool"
      @click="store.tool = tool"
    />
  </FloatingBar>
</template>
