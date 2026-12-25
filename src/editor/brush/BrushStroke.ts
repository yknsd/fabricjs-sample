import { classRegistry, FabricObject } from 'fabric'

import { renderStroke, strokeReach, type Layer, type StrokeShape } from './brushes'
import type { BrushStyle, BrushType } from '../types'

const SHAPE_PROPS = [
  'brushType',
  'brushColor',
  'brushWidth',
  'points',
  'pressures',
  'seed',
] as const

/**
 * ブラシで描いた線。形そのものではなく、通過点と設定だけを保存するため、
 * 後から種類・色・太さを変えられ、履歴や自動保存のデータも小さく済む
 */
export class BrushStroke extends FabricObject {
  static override type = 'BrushStroke'
  static override cacheProperties = [...FabricObject.cacheProperties, ...SHAPE_PROPS]

  // 初期化子を書くと、FabricObject のコンストラクターが設定した値を上書きする
  declare brushType: BrushType
  declare brushColor: string
  declare brushWidth: number
  declare points: number[]
  declare pressures: number[] | undefined
  declare seed: number
  #layers: Layer[] | null = null

  static fromShape({ type, color, width, points, pressures, seed }: StrokeShape): BrushStroke {
    const { centerX, centerY } = getBounds(points)
    return new BrushStroke({
      brushType: type,
      brushColor: color,
      brushWidth: width,
      points: [...points],
      pressures: pressures && [...pressures],
      seed,
      left: centerX,
      top: centerY,
    })
  }

  constructor(options: Partial<BrushStroke>) {
    super({ ...options, strokeWidth: 0 })
    this.#measure()
  }

  get brushStyle(): BrushStyle {
    return { type: this.brushType, color: this.brushColor, width: this.brushWidth }
  }

  setBrushStyle({ type, color, width }: BrushStyle): void {
    this.set({ brushType: type, brushColor: color, brushWidth: width, dirty: true })
    this.#layers = null
    this.#measure()
  }

  override toObject(propertiesToInclude: string[] = []) {
    return super.toObject([...SHAPE_PROPS, 'erasable', ...propertiesToInclude])
  }

  override _render(context: CanvasRenderingContext2D): void {
    const { centerX, centerY } = getBounds(this.points)
    context.translate(-centerX, -centerY)
    drawLayers(context, this.#getLayers())
  }

  override _toSVG(): string[] {
    const { centerX, centerY } = getBounds(this.points)
    const paths = this.#getLayers().map(({ d, color, strokeWidth, opacity = 1 }) =>
      strokeWidth === undefined
        ? `<path d="${d}" fill="${escapeAttribute(color)}" opacity="${String(opacity)}" />\n`
        : `<path d="${d}" fill="none" stroke="${escapeAttribute(color)}" stroke-width="${String(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" opacity="${String(opacity)}" />\n`,
    )
    return [
      '<g ',
      'COMMON_PARTS',
      `><g transform="translate(${String(-centerX)} ${String(-centerY)})">\n`,
      ...paths,
      '</g></g>\n',
    ]
  }

  #getLayers(): Layer[] {
    this.#layers ??= renderStroke({
      ...this.brushStyle,
      points: this.points,
      pressures: this.pressures,
      seed: this.seed,
    })
    return this.#layers
  }

  #measure(): void {
    const bounds = getBounds(this.points)
    const reach = strokeReach(this.brushStyle) * 2
    this.set({ width: bounds.width + reach, height: bounds.height + reach })
    this.setCoords()
  }
}

classRegistry.setClass(BrushStroke)

export function drawLayers(context: CanvasRenderingContext2D, layers: Layer[]): void {
  const alpha = context.globalAlpha
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const { d, color, strokeWidth, opacity = 1 } of layers) {
    context.globalAlpha = alpha * opacity
    if (strokeWidth === undefined) {
      context.fillStyle = color
      context.fill(new Path2D(d))
    } else {
      context.strokeStyle = color
      context.lineWidth = strokeWidth
      context.stroke(new Path2D(d))
    }
  }
  context.globalAlpha = alpha
}

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"]/g, (char) => `&#${String(char.charCodeAt(0))};`)
}

function getBounds(points: readonly number[]) {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  points.forEach((value, index) => {
    if (index % 2 === 0) {
      minX = Math.min(minX, value)
      maxX = Math.max(maxX, value)
    } else {
      minY = Math.min(minY, value)
      maxY = Math.max(maxY, value)
    }
  })
  return {
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  }
}
