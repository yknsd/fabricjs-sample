<script setup lang="ts">
import { renderStroke } from '@/editor/brushes'
import { BRUSH_TYPES, type BrushType } from '@/editor/types'

const model = defineModel<BrushType>({ required: true })

const WAVE = Array.from({ length: 23 }, (_, i) => [8 + i * 2, 20 + Math.sin(i / 3.5) * 8]).flat()
const STAMP = [30, 20]

const previews = BRUSH_TYPES.map((type) => {
  const isStamp = type === 'star' || type === 'heart'
  return {
    type,
    layers: renderStroke({
      type,
      color: 'currentColor',
      width: isStamp ? 7 : 5,
      points: isStamp ? STAMP : WAVE,
      seed: 7,
    }),
  }
})
</script>

<template>
  <div class="grid grid-cols-4 gap-1.5 max-lg:grid-cols-8" role="radiogroup" aria-label="Brush">
    <label
      v-for="{ type, layers } in previews"
      :key="type"
      class="text-muted-foreground has-checked:bg-muted has-checked:text-foreground hover:bg-muted/60 has-focus-visible:ring-ring cursor-pointer rounded-lg pt-1 pb-1.5 relative text-center text-xs capitalize has-focus-visible:ring-2"
    >
      <input v-model="model" type="radio" name="brush" class="sr-only" :value="type" />
      <svg viewBox="0 0 60 40" class="text-foreground w-full" aria-hidden="true">
        <path
          v-for="(layer, index) in layers"
          :key="index"
          :d="layer.d"
          :fill="layer.strokeWidth === undefined ? layer.color : 'none'"
          :stroke="layer.strokeWidth === undefined ? 'none' : layer.color"
          :stroke-width="layer.strokeWidth"
          :opacity="layer.opacity"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span class="max-sm:sr-only">{{ type }}</span>
    </label>
  </div>
</template>
