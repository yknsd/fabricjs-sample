<script setup lang="ts">
const SWATCHES = {
  White: '#ffffff',
  Black: '#171717',
  Red: '#ef4444',
  Yellow: '#facc15',
  Green: '#22c55e',
  Blue: '#3b82f6',
}

const model = defineModel<string>({ required: true })
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="mb-2">Color</legend>
    <div class="flex items-center justify-between">
      <button
        v-for="(color, name) in SWATCHES"
        :key="name"
        type="button"
        class="aria-pressed:ring-foreground ring-offset-card focus-visible:ring-ring size-6 rounded-full pointer-coarse:size-8 border outline-none focus-visible:ring-2 aria-pressed:ring-2 aria-pressed:ring-offset-2"
        :style="{ backgroundColor: color }"
        :aria-label="name"
        :aria-pressed="model === color"
        @click="model = color"
      />
      <input
        v-model="model"
        type="color"
        aria-label="Custom color"
        title="Custom color"
        class="h-7 w-8 pointer-coarse:h-8 cursor-pointer rounded border bg-transparent p-0.5"
      />
    </div>
  </fieldset>
</template>
