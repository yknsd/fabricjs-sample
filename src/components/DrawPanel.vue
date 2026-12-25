<script setup lang="ts">
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
</script>

<template>
  <div class="space-y-4 text-sm">
    <label class="flex items-center justify-between">
      Color
      <input
        type="color"
        :value="store.brush.color"
        @input="store.updateBrush({ color: ($event.target as HTMLInputElement).value })"
      />
    </label>
    <label class="block">
      <span class="flex justify-between">
        Width <output>{{ store.brush.width }}px</output>
      </span>
      <input
        type="range"
        class="w-full"
        min="1"
        max="50"
        :value="store.brush.width"
        @input="store.updateBrush({ width: ($event.target as HTMLInputElement).valueAsNumber })"
      />
    </label>
  </div>
</template>
