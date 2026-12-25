<script setup lang="ts">
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { computed, useTemplateRef } from 'vue'

import { clamp } from '@/editor/geometry'
import { createPalette, MAX_COLUMNS, MAX_ROWS } from '@/lib/palette'

const model = defineModel<string>({ required: true })

const area = useTemplateRef('area')
const { width, height } = useElementSize(area)
const isCoarse = useMediaQuery('(pointer: coarse)')
const cell = computed(() => (isCoarse.value ? 40 : 32))

const columns = computed(() => clamp(Math.floor(width.value / cell.value), 6, MAX_COLUMNS))
const rows = computed(() => clamp(Math.floor(height.value / cell.value), 1, MAX_ROWS))
/** 全ての色を表示しても余るときは、1 つずつを大きくする */
const rowHeight = computed(() =>
  rows.value === MAX_ROWS
    ? Math.max(cell.value, Math.min(height.value / MAX_ROWS, width.value / columns.value))
    : cell.value,
)
const swatches = computed(() => createPalette(columns.value, rows.value))
</script>

<template>
  <div class="flex flex-1 flex-col gap-1.5" role="group" aria-label="Color">
    <div class="flex shrink-0 items-center justify-between">
      <span>Color</span>
      <input
        v-model="model"
        type="color"
        aria-label="Custom color"
        title="Custom color"
        class="h-7 w-10 cursor-pointer rounded-md border bg-transparent p-0.5 pointer-coarse:h-9 pointer-coarse:w-12"
      />
    </div>
    <!-- 色の数が領域の大きさに影響しないように、一覧は absolute で重ねる -->
    <div ref="area" class="relative -mx-1 min-h-8 flex-1 pointer-coarse:min-h-10">
      <div
        class="absolute inset-x-0 top-0 grid justify-items-center"
        :style="{
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gridAutoRows: `${rowHeight}px`,
        }"
      >
        <button
          v-for="{ name, color } in swatches"
          :key="name"
          type="button"
          class="aria-pressed:ring-foreground ring-offset-card focus-visible:ring-ring self-center rounded-full border outline-none focus-visible:ring-2 aria-pressed:ring-2 aria-pressed:ring-offset-2"
          :style="{
            backgroundColor: color,
            width: `${rowHeight - 8}px`,
            height: `${rowHeight - 8}px`,
          }"
          :aria-label="name"
          :aria-pressed="model === color"
          :title="name"
          @click="model = color"
        />
      </div>
    </div>
  </div>
</template>
