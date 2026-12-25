<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'

import DragHandle from '@/components/DragHandle.vue'
import DrawPanel from '@/components/DrawPanel.vue'
import EraserPanel from '@/components/EraserPanel.vue'
import FilterPanel from '@/components/FilterPanel.vue'
import TextPanel from '@/components/TextPanel.vue'
import { Button } from '@/components/ui/button'
import { usePanelRect } from '@/composables/usePanelRect'
import { brushLabel } from '@/editor/brushes'
import { fitRect, MARGIN, resizeRect, type Edges, type Rect } from '@/lib/rect'
import { useEditorStore } from '@/stores/editor'

defineProps<{ source: HTMLCanvasElement }>()
const emit = defineEmits<{ remove: []; moved: [] }>()

const KEY_STEP = 32
const EDGES = [
  { edges: { x: 'left' }, label: 'Resize from left', class: 'inset-y-3 -left-1.5 w-3' },
  { edges: { x: 'right' }, label: 'Resize from right', class: 'inset-y-3 -right-1.5 w-3' },
  { edges: { y: 'top' }, label: 'Resize from top', class: 'inset-x-3 -top-1.5 h-3' },
  { edges: { y: 'bottom' }, label: 'Resize from bottom', class: 'inset-x-3 -bottom-1.5 h-3' },
] as const
const CORNERS = [
  { edges: { x: 'left', y: 'top' }, class: '-top-2 -left-2 cursor-nwse-resize' },
  { edges: { x: 'right', y: 'top' }, class: '-top-2 -right-2 cursor-nesw-resize rotate-90' },
  { edges: { x: 'right', y: 'bottom' }, class: '-right-2 -bottom-2 cursor-nwse-resize rotate-180' },
  { edges: { x: 'left', y: 'bottom' }, class: '-bottom-2 -left-2 cursor-nesw-resize -rotate-90' },
] as const

const store = useEditorStore()
const { rect, layout, isDefault, viewport, reset } = usePanelRect()
const root = useTemplateRef('root')
const { height: renderedHeight } = useElementSize(root, undefined, { box: 'border-box' })
const titles = {
  text: 'Text',
  draw: 'Brush',
  erase: 'Eraser',
  filter: 'Filter',
  multiple: 'Selection',
}

/** 色の一覧があるパネルだけ、高さを変えられる。他は中身に合わせる */
const hasPalette = computed(() => store.panel === 'draw' || store.panel === 'text')
const edges = computed(() => EDGES.filter(({ edges }) => hasPalette.value || 'x' in edges))

const position = computed(() => {
  if (hasPalette.value) return rect.value
  const { y, height } = rect.value
  const isAtBottom = isDefault.value && layout.value === 'bottom'
  const top = isAtBottom ? y + height - renderedHeight.value : y
  return fitRect({ ...rect.value, y: top, height: renderedHeight.value }, viewport.value)
})

let initial: Rect = rect.value
const isMoving = ref(false)

function start() {
  initial = position.value
}

function startMove() {
  start()
  isMoving.value = true
}

function endMove() {
  isMoving.value = false
  emit('moved')
}

function moveBy(x: number, y: number) {
  const next = fitRect({ ...initial, x: initial.x + x, y: initial.y + y }, viewport.value)
  rect.value = { ...next, height: hasPalette.value ? next.height : rect.value.height }
}

function resizeBy(edges: Edges, x: number, y: number) {
  const next = resizeRect(initial, edges, { x, y }, viewport.value)
  rect.value = { ...next, height: hasPalette.value ? next.height : rect.value.height }
}

function moveByKey(event: KeyboardEvent) {
  const directions: Record<string, [number, number] | undefined> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  const direction = directions[event.key]
  if (!direction) return
  event.preventDefault()
  start()
  moveBy(direction[0] * KEY_STEP, direction[1] * KEY_STEP)
  emit('moved')
}

function resetRect() {
  reset()
  emit('moved')
}
</script>

<template>
  <aside
    v-if="store.panel"
    ref="root"
    class="glass pointer-events-auto absolute flex flex-col rounded-xl border text-sm shadow-md"
    :style="{
      left: `${position.x}px`,
      top: `${position.y}px`,
      width: `${position.width}px`,
      height: hasPalette ? `${position.height}px` : undefined,
      maxHeight: `${viewport.height - MARGIN * 2}px`,
    }"
    :data-moving="isMoving"
    :aria-label="titles[store.panel]"
  >
    <DragHandle
      class="relative flex shrink-0 cursor-grab items-center justify-between px-4 pt-4 pb-2 active:cursor-grabbing"
      title="Drag to move, double-click to reset"
      @start="startMove"
      @drag="moveBy"
      @end="endMove"
      @dblclick="resetRect"
    >
      <button
        type="button"
        class="focus-visible:ring-ring absolute inset-x-0 top-1 mx-auto h-3 w-12 cursor-[inherit] rounded-full outline-none focus-visible:ring-2"
        aria-label="Move panel with the arrow keys"
        @keydown="moveByKey"
      >
        <span class="bg-muted-foreground/40 mx-auto block h-1 w-9 rounded-full" />
      </button>
      <h2 class="flex h-7 items-center font-medium">
        {{ titles[store.panel] }}
        <span
          v-if="store.panel === 'draw'"
          class="text-muted-foreground ml-2 inline-block font-normal first-letter:uppercase"
          >{{ brushLabel(store.brush.type) }}</span
        >
      </h2>
      <Button
        v-if="store.selectionKind"
        variant="destructive"
        size="icon-sm"
        class="pointer-coarse:size-9"
        aria-label="Delete selection"
        title="Delete selection"
        @pointerdown.stop
        @dblclick.stop
        @click="$emit('remove')"
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </DragHandle>

    <div
      class="flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto px-4 pt-2 pb-4"
      :class="{ '[container-type:size]': hasPalette }"
    >
      <TextPanel v-if="store.panel === 'text'" />
      <DrawPanel v-else-if="store.panel === 'draw'" />
      <EraserPanel v-else-if="store.panel === 'erase'" />
      <FilterPanel v-else-if="store.panel === 'filter'" :source="source" />
      <p v-else class="text-muted-foreground">Drag to move, or use the handles to resize.</p>
    </div>

    <DragHandle
      v-for="edge in edges"
      :key="edge.label"
      class="absolute rounded-full"
      :class="[edge.class, 'x' in edge.edges ? 'cursor-ew-resize' : 'cursor-ns-resize']"
      :label="edge.label"
      :orientation="'x' in edge.edges ? 'vertical' : 'horizontal'"
      :value="Math.round('x' in edge.edges ? position.width : position.height)"
      @start="start"
      @drag="(x, y) => resizeBy(edge.edges, x, y)"
      @end="$emit('moved')"
    />
    <template v-if="hasPalette">
      <DragHandle
        v-for="corner in CORNERS"
        :key="corner.class"
        class="text-muted-foreground/60 hover:text-foreground absolute size-5 p-[7px] pointer-coarse:size-8"
        :class="corner.class"
        @start="start"
        @drag="(x, y) => resizeBy(corner.edges, x, y)"
        @end="$emit('moved')"
      >
        <!-- パネルの角丸に重ねる -->
        <svg viewBox="0 0 14 14" class="size-3.5 overflow-visible" aria-hidden="true">
          <path
            d="M1 14A13 13 0 0 1 14 1"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </DragHandle>
    </template>
  </aside>
</template>
