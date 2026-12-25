<script setup lang="ts">
import { brushLabel, isStamp, renderStroke } from '@/editor/brush/brushes'
import { BRUSH_TYPES, type BrushType } from '@/editor/types'

const model = defineModel<BrushType>({ required: true })

const WAVE = Array.from({ length: 23 }, (_, i) => [8 + i * 2, 20 + Math.sin(i / 3.5) * 8]).flat()
const STAMP = [30, 20]

const previews = BRUSH_TYPES.map((type) => ({
  type,
  layers: renderStroke({
    type,
    color: 'currentColor',
    width: isStamp(type) ? 8 : 5,
    points: isStamp(type) ? STAMP : WAVE,
    seed: 7,
  }),
}))
</script>

<template>
  <div
    class="short:auto-cols-[2.75rem] short:grid-flow-col short:grid-cols-none short:grid-rows-2 short:overflow-x-auto -mx-1 grid shrink-0 grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1 pointer-coarse:grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))]"
    role="radiogroup"
    aria-label="Brush"
  >
    <label
      v-for="{ type, layers } in previews"
      :key="type"
      :title="brushLabel(type)"
      class="has-checked:bg-foreground/10 hover:bg-muted has-focus-visible:ring-ring relative flex cursor-pointer items-center rounded-md py-1 has-focus-visible:ring-2 has-focus-visible:ring-inset pointer-coarse:min-h-10"
    >
      <input
        v-model="model"
        type="radio"
        name="brush"
        class="sr-only"
        :value="type"
        :aria-label="brushLabel(type)"
      />
      <svg viewBox="4 4 52 32" class="w-full" aria-hidden="true">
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
    </label>
  </div>
</template>
