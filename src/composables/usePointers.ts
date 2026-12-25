import { useEventListener } from '@vueuse/core'
import type { ShallowRef } from 'vue'

import type { ImageEditor } from '@/editor/ImageEditor'
import { measurePinch, type Pinch } from '@/editor/pinch'

/** ペンを使った後、指 1 本では描かない時間（ミリ秒）。ペンより先に触れる手のひらを避ける */
const PALM_GRACE = 1500

/**
 * 指・ペン・手のひらを見分け、Fabric に渡す操作を 1 つに絞る。
 * 指 1 本とペンは Fabric に渡し、指 2 本は拡大・移動に使い、ペンを使う間の指は無視する
 */
export function usePointers(
  stage: Readonly<ShallowRef<HTMLElement | null>>,
  editor: Readonly<ShallowRef<ImageEditor | null>>,
) {
  const touches = new Map<number, PointerEvent>()
  const palms = new Set<number>()
  /** Fabric に渡している指 */
  let owner: number | null = null
  let pen: number | null = null
  let lastPenTime = -Infinity
  let isPinching = false
  let previous: Pinch | null = null

  function measure(): Pinch | null {
    const [a, b] = [...touches.values()]
    if (!stage.value || touches.size < 2) return null
    return measurePinch(a, b, stage.value.getBoundingClientRect())
  }

  function cancelOwner() {
    if (owner === null) return
    owner = null
    editor.value?.cancelInteraction()
  }

  function startPen(event: PointerEvent) {
    // 先に触れていたのは、手のひらとみなす
    cancelOwner()
    for (const id of touches.keys()) palms.add(id)
    touches.clear()
    isPinching = false
    previous = null
    pen = event.pointerId
  }

  function startTouch(event: PointerEvent) {
    if (pen !== null) {
      palms.add(event.pointerId)
      event.stopPropagation()
      return
    }
    touches.set(event.pointerId, event)
    if (touches.size >= 2) {
      event.stopPropagation()
      cancelOwner()
      isPinching = true
      previous = measure()
      return
    }
    const isAfterPen = event.timeStamp - lastPenTime < PALM_GRACE
    if (isAfterPen && editor.value?.isDrawing) event.stopPropagation()
    else owner = event.pointerId
  }

  function move(event: PointerEvent) {
    if (event.pointerType === 'pen') lastPenTime = event.timeStamp
    const { pointerId } = event
    if (palms.has(pointerId)) event.stopPropagation()
    if (!touches.has(pointerId)) return
    touches.set(pointerId, event)
    if (pointerId !== owner) event.stopPropagation()
    if (!isPinching) return
    const current = measure()
    if (previous && current) editor.value?.pinch(previous, current)
    previous = current
  }

  function end(event: PointerEvent) {
    const { pointerId } = event
    const isCanceled = event.type === 'pointercancel'
    if (pointerId === pen) {
      pen = null
      lastPenTime = event.timeStamp
      if (isCanceled) editor.value?.cancelInteraction()
      return
    }
    if (palms.delete(pointerId)) event.stopPropagation()
    if (!touches.delete(pointerId)) return
    if (pointerId !== owner) event.stopPropagation()
    else if (isCanceled) cancelOwner()
    else owner = null
    // 指が 1 本に減っても、全て離すまでは線を描かない
    if (touches.size === 0) isPinching = false
    previous = measure()
  }

  useEventListener(
    stage,
    'pointerdown',
    (event) => {
      if (event.pointerType === 'pen') startPen(event)
      else if (event.pointerType === 'touch') startTouch(event)
    },
    { capture: true },
  )
  // 画面の外やパネルの上で離したときも受け取る
  useEventListener(window, 'pointermove', move, { capture: true })
  useEventListener(window, ['pointerup', 'pointercancel'], end, { capture: true })
  // タッチの後に届く、互換用のマウスイベントとブラウザーの拡大を止める
  useEventListener(
    stage,
    'touchstart',
    (event) => {
      event.preventDefault()
    },
    { passive: false },
  )
}
