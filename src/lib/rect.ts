import { clamp, type Size } from '@/editor/geometry'

export interface Rect extends Size {
  x: number
  y: number
}

/** 動かす辺。角は 2 辺を同時に動かす */
export interface Edges {
  x?: 'left' | 'right'
  y?: 'top' | 'bottom'
}

/** 画面の端との間に残す余白 */
export const MARGIN = 8
export const MIN_SIZE: Size = { width: 248, height: 292 }

/** 画面からはみ出さない位置と大きさにする */
export function fitRect(rect: Rect, viewport: Size): Rect {
  const width = Math.min(rect.width, viewport.width - MARGIN * 2)
  const height = Math.min(rect.height, viewport.height - MARGIN * 2)
  return {
    x: clamp(rect.x, MARGIN, viewport.width - width - MARGIN),
    y: clamp(rect.y, MARGIN, viewport.height - height - MARGIN),
    width,
    height,
  }
}

/** つかんだ辺だけを動かす。反対側の辺は動かない */
export function resizeRect(
  rect: Rect,
  edges: Edges,
  delta: { x: number; y: number },
  viewport: Size,
): Rect {
  const horizontal = resizeAxis(
    { start: rect.x, length: rect.width },
    { moves: edges.x && (edges.x === 'left' ? 'start' : 'end'), delta: delta.x },
    { min: MIN_SIZE.width, limit: viewport.width },
  )
  const vertical = resizeAxis(
    { start: rect.y, length: rect.height },
    { moves: edges.y && (edges.y === 'top' ? 'start' : 'end'), delta: delta.y },
    { min: MIN_SIZE.height, limit: viewport.height },
  )
  return {
    x: horizontal.start,
    width: horizontal.length,
    y: vertical.start,
    height: vertical.length,
  }
}

function resizeAxis(
  { start, length }: { start: number; length: number },
  { moves, delta }: { moves: 'start' | 'end' | undefined; delta: number },
  { min, limit }: { min: number; limit: number },
) {
  if (!moves) return { start, length }
  const end = start + length
  if (moves === 'end') {
    return { start, length: clamp(length + delta, min, Math.max(min, limit - MARGIN - start)) }
  }
  const next = clamp(start + delta, Math.min(MARGIN, end - min), end - min)
  return { start: next, length: end - next }
}
