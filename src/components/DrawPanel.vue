<script setup lang="ts">
import BrushPicker from '@/components/BrushPicker.vue'
import ColorField from '@/components/ColorField.vue'
import SliderField from '@/components/SliderField.vue'
import { isMulticolor } from '@/editor/brush/brushes'
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
</script>

<template>
  <BrushPicker
    :model-value="store.brush.type"
    @update:model-value="store.updateBrush({ type: $event })"
  />
  <ColorField
    v-if="!isMulticolor(store.brush.type)"
    :model-value="store.brush.color"
    @update:model-value="store.updateBrush({ color: $event })"
  />
  <p v-else class="text-muted-foreground flex-1">This brush picks its own colors.</p>
  <SliderField
    class="shrink-0"
    label="Size"
    :min="1"
    :max="60"
    :model-value="store.brush.width"
    @update:model-value="store.updateBrush({ width: $event })"
  />
</template>
