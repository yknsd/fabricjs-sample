<script setup lang="ts">
import ColorField from '@/components/ColorField.vue'
import SliderField from '@/components/SliderField.vue'
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
</script>

<template>
  <ColorField
    :model-value="store.brush.color"
    @update:model-value="store.updateBrush({ color: $event })"
  />
  <SliderField
    label="Width"
    :min="1"
    :max="60"
    :model-value="store.brush.width"
    @update:model-value="store.updateBrush({ width: $event })"
  />
</template>
