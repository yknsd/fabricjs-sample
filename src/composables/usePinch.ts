import { useEventListener } from '@vueuse/core'
import type { ShallowRef } from 'vue'

import type { ImageEditor } from '@/editor/ImageEditor'
import { measurePinch, type Pinch } from '@/editor/pinch'

/** 2 本指での拡大・移動。操作の間は、Fabric にタッチを渡さない */
export function usePinch(
  stage: Readonly<ShallowRef<HTMLElement | null>>,
  editor: Readonly<ShallowRef<ImageEditor | null>>,
) {
  let previous: Pinch | null = null
  let isActive = false

  function measure({ touches }: TouchEvent): Pinch | null {
    const [a, b] = touches
    if (!stage.value || touches.length < 2) return null
    return measurePinch(a, b, stage.value.getBoundingClientRect())
  }

  function block(event: TouchEvent) {
    event.stopPropagation()
    if (event.cancelable) event.preventDefault()
  }

  // Fabric より先に受け取るため、capture で登録する
  const options = { capture: true, passive: false }

  useEventListener(
    stage,
    'touchstart',
    (event) => {
      if (event.touches.length < 2) {
        isActive = false
        return
      }
      block(event)
      if (!isActive) editor.value?.cancelInteraction()
      isActive = true
      previous = measure(event)
    },
    options,
  )
  useEventListener(
    stage,
    'touchmove',
    (event) => {
      // 指が 1 本に減っても、全て離すまでは線を描かない
      if (!isActive) return
      block(event)
      const current = measure(event)
      if (previous && current) editor.value?.pinch(previous, current)
      previous = current
    },
    options,
  )
  // touchend は、Fabric が後始末に使うため止めない
  useEventListener(
    stage,
    ['touchend', 'touchcancel'],
    (event: TouchEvent) => {
      previous = measure(event)
    },
    options,
  )
}
