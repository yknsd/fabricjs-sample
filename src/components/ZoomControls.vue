<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'

import FloatingBar from '@/components/FloatingBar.vue'
import IconButton from '@/components/IconButton.vue'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '@/stores/editor'

defineEmits<{ zoomIn: []; zoomOut: []; fit: [] }>()

const store = useEditorStore()
</script>

<template>
  <FloatingBar role="group" aria-label="Zoom">
    <IconButton
      class="max-sm:pointer-coarse:hidden"
      label="Zoom out"
      shortcut="-"
      side="top"
      :icon="Minus"
      @click="$emit('zoomOut')"
    />
    <Button
      variant="ghost"
      size="lg"
      class="w-14 px-0 tabular-nums max-sm:pointer-fine:hidden pointer-coarse:h-10 max-sm:pointer-coarse:w-12 sm:pointer-coarse:h-11"
      title="Fit to screen (0)"
      :aria-label="`Fit to screen, current zoom ${Math.round(store.zoom * 100)}%`"
      @click="$emit('fit')"
    >
      {{ Math.round(store.zoom * 100) }}%
    </Button>
    <IconButton
      class="max-sm:pointer-coarse:hidden"
      label="Zoom in"
      shortcut="+"
      side="top"
      :icon="Plus"
      @click="$emit('zoomIn')"
    />
  </FloatingBar>
</template>
