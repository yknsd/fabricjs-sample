import type { Insets } from './types'

export interface Size {
  width: number
  height: number
}

export type Transform = [number, number, number, number, number, number]

/** 縦横比を保ったまま、長辺を edge に合わせる倍率を返す */
export function scaleToEdge({ width, height }: Size, edge: number): number {
  return edge / Math.max(width, height)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/** 余白を除いた領域の中央に content 全体が収まる変換を返す */
export function fitTransform(content: Size, viewport: Size, insets: Insets): Transform {
  const width = Math.max(viewport.width - insets.left - insets.right, 1)
  const height = Math.max(viewport.height - insets.top - insets.bottom, 1)
  const scale = Math.min(width / content.width, height / content.height)
  return [
    scale,
    0,
    0,
    scale,
    insets.left + (width - content.width * scale) / 2,
    insets.top + (height - content.height * scale) / 2,
  ]
}
