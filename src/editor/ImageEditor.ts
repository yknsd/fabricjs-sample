import { ClippingGroup, EraserBrush, isTransparent } from '@erase2d/fabric'
import {
  Canvas,
  FabricImage,
  Point,
  Rect,
  Textbox,
  util,
  type FabricObject,
  type TextboxProps,
  type TPointerEventInfo,
} from 'fabric'

import { BrushStroke } from './brush/BrushStroke'
import { createFilters } from './filter/filters'
import { clamp, fitTransform, scaleToEdge, type Size } from './geometry'
import { History } from './history/history'
import type { Pinch } from './pinch'
import { parseState, type EditorState } from './history/state'
import { StrokeBrush } from './brush/StrokeBrush'
import type {
  BrushStyle,
  ExportFormat,
  FilterName,
  Insets,
  Selection,
  TextAlign,
  TextStyle,
  Tool,
} from './types'

/** 画像の解像度によらず、文字や線が同じ大きさに見えるようにそろえる長辺 */
const SCENE_EDGE = 1000
const TEXTBOX_WIDTH = 240
const MIN_ZOOM = 0.05
const MAX_ZOOM = 16
const STYLE_COMMIT_DELAY = 300
const ACCENT_COLOR = '#2563eb'

export interface HistoryState {
  canUndo: boolean
  canRedo: boolean
  filter: FilterName
  /** 自動保存用。restore() に渡すと復元できる */
  serialized: string
}

export interface ImageEditorOptions {
  source: HTMLCanvasElement
  viewport: Size
  insets: Insets
  textStyle: TextStyle
  brush: BrushStyle
  eraserWidth: number
  onSelectionChange: (selection: Selection | null) => void
  onToolChange: (tool: Tool) => void
  onHistoryChange: (state: HistoryState) => void
  onZoomChange: (zoom: number) => void
}

/** Fabric.js の操作をまとめる。Vue には依存しない */
export class ImageEditor {
  readonly #canvas: Canvas
  readonly #image: FabricImage
  readonly #source: HTMLCanvasElement
  readonly #scene: Size
  /** 元画像 1px に対するシーン座標の大きさ */
  readonly #sceneScale: number
  readonly #options: ImageEditorOptions
  readonly #history: History<string>
  readonly #strokeBrush: StrokeBrush
  readonly #eraser: EraserBrush
  #insets: Insets
  #isFitted = true
  #tool: Tool = 'select'
  #filter: FilterName = 'none'
  #textStyle: TextStyle
  #panFrom: Point | null = null
  #commitTimer: ReturnType<typeof setTimeout> | undefined
  #restoreId = 0
  #isErasingCanceled = false

  constructor(element: HTMLCanvasElement, options: ImageEditorOptions) {
    const { source, viewport } = options
    this.#options = options
    this.#source = source
    this.#insets = options.insets
    this.#textStyle = options.textStyle
    this.#sceneScale = scaleToEdge(source, SCENE_EDGE)
    this.#scene = {
      width: source.width * this.#sceneScale,
      height: source.height * this.#sceneScale,
    }

    const center = { left: this.#scene.width / 2, top: this.#scene.height / 2 }
    this.#canvas = new Canvas(element, {
      ...viewport,
      preserveObjectStacking: true,
      // 筆圧と、ペン・指の区別を受け取る
      enablePointerEvents: true,
      controlsAboveOverlay: true,
      selectionColor: `${ACCENT_COLOR}1a`,
      selectionBorderColor: ACCENT_COLOR,
      // 画像からはみ出した部分は書き出されないため、画面にも表示しない
      clipPath: new Rect({ ...this.#scene, ...center, strokeWidth: 0, excludeFromExport: true }),
    })
    this.#image = new FabricImage(source, {
      ...center,
      scaleX: this.#sceneScale,
      scaleY: this.#sceneScale,
      selectable: false,
      evented: false,
    })
    this.#canvas.add(this.#image)
    this.#strokeBrush = new StrokeBrush(this.#canvas, {
      scene: this.#scene,
      style: options.brush,
      onStroke: (stroke) => {
        this.#add(stroke)
        this.#commit()
      },
    })
    this.#eraser = new EraserBrush(this.#canvas)
    this.setEraserWidth(options.eraserWidth)
    this.#history = new History(this.#serialize())

    this.#bindEvents()
    this.fit()
  }

  setTool(tool: Tool): void {
    if (tool === this.#tool) return
    this.#canvas.discardActiveObject()
    this.#applyTool(tool)
    this.#canvas.requestRenderAll()
  }

  /** 選択中の線と、この後に描く線に適用する */
  setBrush(style: BrushStyle): void {
    this.#strokeBrush.setStyle(style)
    const active = this.#canvas.getActiveObject()
    if (!(active instanceof BrushStroke)) return
    active.setBrushStyle(style)
    this.#scheduleCommit()
  }

  setEraserWidth(width: number): void {
    this.#eraser.width = width
  }

  /** 選択中のテキストと、この後に追加するテキストに適用する */
  setTextStyle(style: TextStyle): void {
    this.#textStyle = style
    const active = this.#canvas.getActiveObject()
    if (!(active instanceof Textbox)) return
    active.set(toTextboxProps(style))
    active.setCoords()
    this.#scheduleCommit()
  }

  setFilter(name: FilterName): void {
    if (name === this.#filter) return
    this.#applyFilter(name)
    this.#commit()
  }

  removeSelection(): void {
    const objects = this.#canvas.getActiveObjects()
    if (objects.length === 0) return
    this.#canvas.discardActiveObject()
    this.#canvas.remove(...objects)
    this.#commit()
  }

  clearSelection(): void {
    this.#canvas.discardActiveObject()
    this.#canvas.requestRenderAll()
  }

  async undo(): Promise<void> {
    this.#flush()
    if (this.#history.undo()) await this.#loadPresent()
  }

  async redo(): Promise<void> {
    this.#flush()
    if (this.#history.redo()) await this.#loadPresent()
  }

  /** 自動保存した状態を読み込む。元に戻す操作の対象にもなる */
  async restore(serialized: string): Promise<void> {
    if (this.#history.push(serialized)) await this.#loadPresent()
  }

  resize(viewport: Size, insets: Insets): void {
    this.#insets = insets
    this.#canvas.setDimensions(viewport)
    if (this.#isFitted) this.fit()
  }

  fit(): void {
    this.#canvas.setViewportTransform(fitTransform(this.#scene, this.#canvas, this.#insets))
    this.#isFitted = true
    this.#notifyZoom()
  }

  zoomBy(factor: number, point = this.#canvas.getCenterPoint()): void {
    const zoom = this.#canvas.getZoom() * this.#sceneScale
    const next = clamp(zoom * factor, MIN_ZOOM, MAX_ZOOM)
    this.#canvas.zoomToPoint(point, next / this.#sceneScale)
    this.#isFitted = false
    this.#notifyZoom()
  }

  get isDrawing(): boolean {
    return this.#canvas.isDrawingMode
  }

  /** 進行中の操作を取り消す。2 本目の指やペンが触れたときに使う */
  cancelInteraction(): void {
    this.#strokeBrush.cancel()
    this.#isErasingCanceled = true
    this.#panFrom = null
    // Fabric には、指を離したと伝えて終わらせる
    this.#canvas.upperCanvasEl.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, isPrimary: true }),
    )
    const active = this.#canvas.getActiveObject()
    if (active && isBlankText(active)) this.clearSelection()
  }

  /** 2 本の指の動きに合わせて、拡大と移動を同時に行う */
  pinch(from: Pinch, to: Pinch): void {
    this.#panBy(new Point(to.x - from.x, to.y - from.y))
    this.zoomBy(to.distance / from.distance, new Point(to.x, to.y))
  }

  async export(format: ExportFormat): Promise<Blob> {
    this.#flush()

    switch (format) {
      case 'svg': {
        return new Blob([this.#toSVG()], { type: 'image/svg+xml' })
      }
      case 'json':
        return new Blob([JSON.stringify(this.#canvas.toJSON())], { type: 'application/json' })
      default:
        return this.#exportRaster(format)
    }
  }

  async dispose(): Promise<void> {
    clearTimeout(this.#commitTimer)
    this.#restoreId++
    await this.#canvas.dispose()
  }

  #bindEvents(): void {
    const canvas = this.#canvas
    canvas.on('mouse:down', (event) => {
      this.#handleMouseDown(event)
    })
    canvas.on('mouse:move', ({ viewportPoint }) => {
      if (!this.#panFrom) return
      this.#panBy(viewportPoint.subtract(this.#panFrom))
      this.#panFrom = viewportPoint
    })
    canvas.on('mouse:up', () => {
      this.#panFrom = null
      if (this.#tool === 'pan') canvas.setCursor('grab')
    })
    canvas.on('mouse:wheel', ({ e, viewportPoint }) => {
      e.preventDefault()
      // トラックパッドのピンチは、ctrlKey 付きの wheel として届く
      if (e.ctrlKey || e.metaKey) this.zoomBy(Math.exp(-e.deltaY * 0.01), viewportPoint)
      else this.#panBy(new Point(-e.deltaX, -e.deltaY))
    })
    this.#eraser.on('start', () => {
      this.#isErasingCanceled = false
    })
    this.#eraser.on('end', (event) => {
      event.preventDefault()
      if (this.#isErasingCanceled) this.#canvas.requestRenderAll()
      else void this.#erase(event.detail)
    })
    canvas.on('object:modified', () => {
      this.#commit()
    })
    canvas.on('text:editing:exited', ({ target }) => {
      if (isBlankText(target)) canvas.remove(target)
      if (this.#tool === 'text') {
        this.#applyTool('select')
        this.#options.onToolChange('select')
      }
      this.#commit()
    })
    for (const event of ['selection:created', 'selection:updated', 'selection:cleared'] as const) {
      canvas.on(event, () => {
        const active = canvas.getActiveObject()
        if (active) applyControlStyle(active)
        this.#options.onSelectionChange(this.#describeSelection())
      })
    }
  }

  #applyTool(tool: Tool): void {
    this.#tool = tool
    const canvas = this.#canvas
    canvas.isDrawingMode = tool === 'draw' || tool === 'erase'
    canvas.freeDrawingBrush = tool === 'erase' ? this.#eraser : this.#strokeBrush
    canvas.selection = tool === 'select'
    canvas.skipTargetFind = tool !== 'select' && tool !== 'text'
    canvas.defaultCursor = { pan: 'grab', text: 'text' }[tool as string] ?? 'default'
    canvas.setCursor(canvas.defaultCursor)
  }

  #applyFilter(name: FilterName): void {
    this.#filter = name
    this.#image.filters = createFilters(name, this.#source)
    this.#image.applyFilters()
    this.#canvas.requestRenderAll()
  }

  #add(object: FabricObject): void {
    object.erasable = true
    this.#canvas.add(object)
  }

  #scheduleCommit(): void {
    this.#canvas.requestRenderAll()
    // スライダーの操作中の変化を、1 回分の履歴にまとめる
    clearTimeout(this.#commitTimer)
    this.#commitTimer = setTimeout(() => {
      this.#commit()
    }, STYLE_COMMIT_DELAY)
  }

  #handleMouseDown({ target, scenePoint, viewportPoint }: TPointerEventInfo): void {
    if (this.#tool === 'pan') {
      this.#panFrom = viewportPoint
      this.#canvas.setCursor('grabbing')
    } else if (this.#tool === 'text' && !target) {
      this.#addText(scenePoint)
    }
  }

  #addText(point: Point): void {
    const textbox = new Textbox('', { width: TEXTBOX_WIDTH, ...toTextboxProps(this.#textStyle) })
    textbox.setPositionByOrigin(point, 'center', 'center')
    this.#add(textbox)
    this.#canvas.setActiveObject(textbox)
    textbox.enterEditing()
  }

  async #erase(detail: Parameters<EraserBrush['commit']>[0]): Promise<void> {
    await this.#eraser.commit(detail)
    // 全て消えた線を残すと、見えないまま選択できてしまう
    for (const target of detail.targets) {
      if (await isTransparent(target)) this.#canvas.remove(target)
    }
    this.#canvas.requestRenderAll()
    this.#commit()
  }

  #panBy(delta: Point): void {
    this.#canvas.relativePan(delta)
    this.#isFitted = false
  }

  /** 編集中のテキストと、未記録の変更を確定する */
  #flush(): void {
    this.#canvas.discardActiveObject()
    this.#commit()
  }

  #commit(): void {
    clearTimeout(this.#commitTimer)
    if (this.#history.push(this.#serialize())) this.#notifyHistory()
  }

  #serialize(): string {
    // 元画像は変わらないため、履歴ごとに複製しない
    this.#image.excludeFromExport = true
    const { objects } = this.#canvas.toObject(['erasable']) as {
      objects: Record<string, unknown>[]
    }
    this.#image.excludeFromExport = false
    const state: EditorState = {
      filter: this.#filter,
      objects: objects.filter(({ text }) => typeof text !== 'string' || text.trim() !== ''),
    }
    return JSON.stringify(state)
  }

  async #loadPresent(): Promise<void> {
    const id = ++this.#restoreId
    const state = parseState(this.#history.present)
    const objects = await util.enlivenObjects<FabricObject>(state.objects)
    // 読み込み中に次の操作があれば、そちらを優先する
    if (id !== this.#restoreId) return

    this.#canvas.discardActiveObject()
    this.#canvas.remove(...this.#canvas.getObjects().filter((object) => object !== this.#image))
    for (const object of objects) this.#add(object)
    this.#applyFilter(state.filter)
    this.#notifyHistory()
  }

  #toSVG(): string {
    const canvas = this.#canvas
    const objects = canvas.getObjects()
    // 消しゴムの合成方法は SVG にないため、消した部分がある対象だけを画像にする
    const flattened = objects.map((object) =>
      object.clipPath instanceof ClippingGroup ? this.#flatten(object) : object,
    )
    canvas.renderOnAddRemove = false
    try {
      canvas.remove(...objects)
      canvas.add(...flattened)
      return canvas.toSVG({
        width: String(this.#source.width),
        height: String(this.#source.height),
        viewBox: { x: 0, y: 0, ...this.#scene },
      })
    } finally {
      canvas.remove(...flattened)
      canvas.add(...objects)
      canvas.renderOnAddRemove = true
      canvas.requestRenderAll()
    }
  }

  #flatten(object: FabricObject): FabricImage {
    const multiplier = Math.max(1, 1 / this.#sceneScale)
    const image = object.cloneAsImage({ multiplier, enableRetinaScaling: false })
    const { x, y } = object.getCenterPoint()
    image.set({ left: x, top: y, scaleX: 1 / multiplier, scaleY: 1 / multiplier })
    return image
  }

  async #exportRaster(format: 'jpeg' | 'png'): Promise<Blob> {
    const canvas = this.#canvas
    const { backgroundColor, clipPath, viewportTransform } = canvas
    // 端数の切り捨てで 1px 小さくなるのを防ぐ
    const width = (this.#source.width + 0.01) * this.#sceneScale
    const height = (this.#source.height + 0.01) * this.#sceneScale
    let element: HTMLCanvasElement
    try {
      // JPEG は透過を扱えず、透明な部分が黒になる
      if (format === 'jpeg') canvas.backgroundColor = '#ffffff'
      canvas.clipPath = undefined
      canvas.viewportTransform = [1, 0, 0, 1, 0, 0]
      element = canvas.toCanvasElement(1 / this.#sceneScale, { left: 0, top: 0, width, height })
    } finally {
      canvas.backgroundColor = backgroundColor
      canvas.clipPath = clipPath
      canvas.setViewportTransform(viewportTransform)
    }

    return new Promise((resolve, reject) => {
      element.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Failed to export the canvas'))
        },
        `image/${format}`,
        0.92,
      )
    })
  }

  #describeSelection(): Selection | null {
    const active = this.#canvas.getActiveObject()
    if (!active) return null
    if (active instanceof Textbox) return { kind: 'text', style: fromTextbox(active) }
    if (active instanceof BrushStroke) return { kind: 'stroke', style: active.brushStyle }
    return { kind: 'multiple' }
  }

  #notifyHistory(): void {
    this.#options.onHistoryChange({
      canUndo: this.#history.canUndo,
      canRedo: this.#history.canRedo,
      filter: this.#filter,
      serialized: this.#history.present,
    })
  }

  #notifyZoom(): void {
    this.#options.onZoomChange(this.#canvas.getZoom() * this.#sceneScale)
  }
}

function isBlankText(object: FabricObject): boolean {
  return object instanceof Textbox && object.text.trim() === ''
}

function applyControlStyle(object: FabricObject): void {
  object.set({
    borderColor: ACCENT_COLOR,
    cornerColor: '#ffffff',
    cornerStrokeColor: ACCENT_COLOR,
    cornerStyle: 'circle',
    cornerSize: 10,
    touchCornerSize: 36,
    transparentCorners: false,
  })
  if (object instanceof Textbox) object.setControlsVisibility({ mt: false, mb: false })
}

function toTextboxProps(style: TextStyle) {
  return {
    fill: style.color,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.bold ? 'bold' : 'normal',
    fontStyle: style.italic ? 'italic' : 'normal',
    underline: style.underline,
    linethrough: style.strikethrough,
    textAlign: style.align,
  } satisfies Partial<TextboxProps>
}

function fromTextbox(textbox: Textbox): TextStyle {
  return {
    color: textbox.fill as string,
    fontFamily: textbox.fontFamily,
    fontSize: textbox.fontSize,
    bold: textbox.fontWeight === 'bold',
    italic: textbox.fontStyle === 'italic',
    underline: textbox.underline,
    strikethrough: textbox.linethrough,
    align: textbox.textAlign as TextAlign,
  }
}
