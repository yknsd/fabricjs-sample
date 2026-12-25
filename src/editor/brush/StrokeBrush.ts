import { BaseBrush, type Canvas, type Point, type TPointerEvent } from 'fabric'

import { getTexture, renderStroke, type StrokeShape } from './brushes'
import { BrushStroke, drawLayers } from './BrushStroke'
import type { Size } from '../geometry'
import type { BrushStyle } from '../types'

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
  readonly #pattern = createContext()
  /** 模様に描き終えた座標の数と、そのときの表示位置 */
  #patterned = { length: 0, view: '' }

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
      pressures: isPen(e) ? [] : undefined,
      seed: Math.floor(Math.random() * 2 ** 31),
    }
    this.#patterned = { length: 0, view: '' }
    this.#addPoint(pointer, e)
    this._render()
  }

  override onMouseMove(pointer: Point, { e }: { e: TPointerEvent }): void {
    if (this.#addPoint(pointer, e)) this._render()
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
    this.#drawShape(context, this.#shape)
    context.restore()
  }

  #drawShape(context: CanvasRenderingContext2D, shape: StrokeShape): void {
    const texture = getTexture(shape.type)
    if (!texture) {
      drawLayers(context, renderStroke(shape))
      return
    }
    drawLayers(context, texture.base(shape))

    const pattern = this.#pattern
    const view = context.getTransform()
    if (this.#patterned.view !== view.toString()) {
      // 大きさの代入は、描いた内容も消す
      pattern.canvas.width = context.canvas.width
      pattern.canvas.height = context.canvas.height
      pattern.setTransform(view)
      this.#patterned = { length: 0, view: view.toString() }
    }
    // 前回の最後の点から描き、線をつなげる
    const start = Math.max(this.#patterned.length - 2, 0)
    const layer = texture.pattern({
      ...shape,
      points: shape.points.slice(start),
      pressures: shape.pressures?.slice(start / 2),
    })
    this.#patterned.length = shape.points.length
    // 継ぎ目が濃くならないように、不透明で描いてから、まとめて透かす
    drawLayers(pattern, [{ ...layer, opacity: 1 }])

    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalAlpha = layer.opacity ?? 1
    context.drawImage(pattern.canvas, 0, 0)
  }

  #addPoint({ x, y }: Point, event: TPointerEvent): boolean {
    if (!this.#shape) return false
    const { points, pressures } = this.#shape
    const lastX = points.at(-2)
    const lastY = points.at(-1)
    if (lastX !== undefined && lastY !== undefined) {
      if (Math.hypot(x - lastX, y - lastY) < MIN_DISTANCE) return false
    }
    this.#shape.points = [...points, Math.round(x * 10) / 10, Math.round(y * 10) / 10]
    if (pressures) {
      const pressure = isPen(event) ? event.pressure : (pressures.at(-1) ?? 0)
      this.#shape.pressures = [...pressures, Math.round(pressure * 100) / 100]
    }
    return true
  }
}

function createContext(): CanvasRenderingContext2D {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('Canvas is not supported')
  return context
}

function isPrimary(event: TPointerEvent): boolean {
  return 'button' in event && event.button === 0
}

function isPen(event: TPointerEvent): event is PointerEvent {
  return 'pointerType' in event && event.pointerType === 'pen'
}
