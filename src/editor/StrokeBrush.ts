import { BaseBrush, type Canvas, type Point, type TPointerEvent } from 'fabric'

import { renderStroke, type StrokeShape } from './brushes'
import { BrushStroke, drawLayers } from './BrushStroke'
import type { Size } from './geometry'
import type { BrushStyle } from './types'

/** これより近い点は省く（シーン座標） */
const MIN_DISTANCE = 2

interface Options {
  scene: Size
  style: BrushStyle
  onStroke: (stroke: BrushStroke) => void
}

/** 描いている間の線を表示し、描き終えたら BrushStroke にする */
export class StrokeBrush extends BaseBrush {
  readonly #options: Options
  #shape: StrokeShape | null = null

  constructor(canvas: Canvas, options: Options) {
    super(canvas)
    this.#options = options
  }

  setStyle(style: BrushStyle): void {
    this.#options.style = style
  }

  override onMouseDown(pointer: Point, { e }: { e: TPointerEvent }): void {
    if (!isPrimary(e)) return
    this.#shape = {
      ...this.#options.style,
      points: [],
      seed: Math.floor(Math.random() * 2 ** 31),
    }
    this.#addPoint(pointer)
    this._render()
  }

  override onMouseMove(pointer: Point): void {
    if (this.#addPoint(pointer)) this._render()
  }

  override onMouseUp(): boolean {
    const shape = this.#shape
    this.#shape = null
    this.canvas.clearContext(this.canvas.contextTop)
    if (shape) this.#options.onStroke(BrushStroke.fromShape(shape))
    return false
  }

  /** 描いている途中の線を取り消す */
  cancel(): void {
    this.#shape = null
    this.canvas.clearContext(this.canvas.contextTop)
  }

  override _render(): void {
    if (!this.#shape) return
    const context = this.canvas.contextTop
    const { width, height } = this.#options.scene
    this.canvas.clearContext(context)
    this._saveAndTransform(context)
    context.beginPath()
    context.rect(0, 0, width, height)
    context.clip()
    drawLayers(context, renderStroke(this.#shape))
    context.restore()
  }

  #addPoint({ x, y }: Point): boolean {
    if (!this.#shape) return false
    const { points } = this.#shape
    const lastX = points.at(-2)
    const lastY = points.at(-1)
    if (lastX !== undefined && lastY !== undefined) {
      if (Math.hypot(x - lastX, y - lastY) < MIN_DISTANCE) return false
    }
    this.#shape.points = [...points, Math.round(x * 10) / 10, Math.round(y * 10) / 10]
    return true
  }
}

function isPrimary(event: TPointerEvent): boolean {
  if ('touches' in event) return event.touches.length <= 1
  return event.button === 0
}
