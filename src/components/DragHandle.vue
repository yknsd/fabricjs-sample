<script setup lang="ts">
/** ドラッグした距離を、開始位置からの差で伝える */
const props = defineProps<{
  /** 縁のつまみだけに指定し、キーボードでも動かせるようにする */
  orientation?: 'vertical' | 'horizontal'
  label?: string
  value?: number
}>()
const emit = defineEmits<{ start: []; drag: [x: number, y: number]; end: [] }>()

const KEY_STEP = 32
let origin: { x: number; y: number } | null = null

function start(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  origin = { x: event.clientX, y: event.clientY }
  emit('start')
}

function move(event: PointerEvent) {
  if (origin && event.isPrimary) emit('drag', event.clientX - origin.x, event.clientY - origin.y)
}

function end() {
  if (!origin) return
  origin = null
  emit('end')
}

function step(event: KeyboardEvent) {
  if (!props.orientation) return
  const isVertical = props.orientation === 'vertical'
  const keys = isVertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
  const index = keys.indexOf(event.key)
  if (index === -1) return
  event.preventDefault()
  const distance = index === 0 ? -KEY_STEP : KEY_STEP
  emit('start')
  emit('drag', isVertical ? distance : 0, isVertical ? 0 : distance)
  emit('end')
}
</script>

<template>
  <div
    class="focus-visible:bg-ring touch-none outline-none"
    :role="orientation ? 'separator' : undefined"
    :aria-label="label"
    :aria-orientation="orientation"
    :aria-valuenow="orientation && value"
    :tabindex="orientation ? 0 : undefined"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @keydown="step"
  >
    <slot />
  </div>
</template>
