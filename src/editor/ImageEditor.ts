import {
  Canvas,
  FabricImage,
  PencilBrush,
  Point,
  Textbox,
  type TextboxProps,
  type TPointerEventInfo,
} from 'fabric'

import { createFilters, type FilterName } from './filters'
import { fitScale } from './geometry'
import type { BrushStyle, ExportFormat, TextAlign, TextStyle, Tool } from './types'

const MIN_DISPLAY_EDGE = 320
const TEXTBOX_WIDTH = 160

export interface Selection {
  /** テキストを 1 つだけ選択しているときの書式 */
  textStyle: TextStyle | null
}

export interface ImageEditorOptions {
  source: HTMLCanvasElement
  maxDisplayEdge: number
  textStyle: TextStyle
  onSelectionChange?: (selection: Selection | null) => void
}

/** Fabric.js の操作をまとめる。Vue には依存しない */
export class ImageEditor {
  readonly #canvas: Canvas
  readonly #image: FabricImage
  readonly #displayScale: number
  readonly #onSelectionChange: ImageEditorOptions['onSelectionChange']
  #tool: Tool = 'filter'
  #textStyle: TextStyle
  #wasEditing = false

  constructor(element: HTMLCanvasElement, options: ImageEditorOptions) {
    const { source, maxDisplayEdge } = options
    this.#textStyle = options.textStyle
    this.#onSelectionChange = options.onSelectionChange
    this.#displayScale = fitScale(source, { min: MIN_DISPLAY_EDGE, max: maxDisplayEdge })

    const width = Math.round(source.width * this.#displayScale)
    const height = Math.round(source.height * this.#displayScale)
    this.#canvas = new Canvas(element, { width, height, preserveObjectStacking: true })

    this.#image = new FabricImage(source, {
      left: width / 2,
      top: height / 2,
      scaleX: width / source.width,
      scaleY: height / source.height,
      selectable: false,
      evented: false,
    })
    this.#canvas.add(this.#image)
    this.#canvas.freeDrawingBrush = new PencilBrush(this.#canvas)

    this.#canvas.on('mouse:down:before', () => {
      this.#wasEditing = this.#activeTextbox?.isEditing ?? false
    })
    this.#canvas.on('mouse:down', (event) => {
      this.#handleMouseDown(event)
    })
    this.#canvas.on('text:editing:exited', ({ target }) => {
      if (target.text.trim() === '') this.#canvas.remove(target)
    })
    for (const event of ['selection:created', 'selection:updated', 'selection:cleared'] as const) {
      this.#canvas.on(event, () => {
        this.#notifySelection()
      })
    }
  }

  setTool(tool: Tool): void {
    this.#tool = tool
    this.#canvas.isDrawingMode = tool === 'draw'
    this.#canvas.discardActiveObject()
    this.#canvas.requestRenderAll()
  }

  setBrush({ color, width }: BrushStyle): void {
    const brush = this.#canvas.freeDrawingBrush
    if (!brush) return
    brush.color = color
    brush.width = width
  }

  /** 選択中のテキストと、この後に追加するテキストに適用する */
  setTextStyle(style: TextStyle): void {
    this.#textStyle = style
    const textbox = this.#activeTextbox
    if (!textbox) return
    textbox.set(toTextboxProps(style))
    textbox.setCoords()
    this.#canvas.requestRenderAll()
  }

  setFilter(name: FilterName): void {
    this.#image.filters = createFilters(name)
    this.#image.applyFilters()
    this.#canvas.requestRenderAll()
  }

  removeSelection(): void {
    const objects = this.#canvas.getActiveObjects()
    this.#canvas.discardActiveObject()
    this.#canvas.remove(...objects)
    this.#canvas.requestRenderAll()
  }

  async export(format: ExportFormat): Promise<Blob> {
    this.#canvas.discardActiveObject()

    switch (format) {
      case 'svg':
        return new Blob([this.#canvas.toSVG()], { type: 'image/svg+xml' })
      case 'json':
        return new Blob([JSON.stringify(this.#canvas.toJSON())], { type: 'application/json' })
      default:
        return this.#exportRaster(format)
    }
  }

  async dispose(): Promise<void> {
    await this.#canvas.dispose()
  }

  async #exportRaster(format: 'jpeg' | 'png'): Promise<Blob> {
    const background = this.#canvas.backgroundColor
    // JPEG は透過を扱えず、透明な部分が黒になる
    if (format === 'jpeg') this.#canvas.backgroundColor = '#ffffff'
    try {
      const blob = await this.#canvas.toBlob({
        format,
        quality: 0.92,
        // 表示サイズではなく、元画像の解像度で書き出す
        multiplier: 1 / this.#displayScale,
      })
      if (!blob) throw new Error('Failed to export the canvas')
      return blob
    } finally {
      this.#canvas.backgroundColor = background
      this.#canvas.requestRenderAll()
    }
  }

  get #activeTextbox(): Textbox | null {
    const active = this.#canvas.getActiveObject()
    return active instanceof Textbox ? active : null
  }

  #handleMouseDown({ target, scenePoint }: TPointerEventInfo): void {
    // 編集中に外側を押したときは、編集を終えるだけにする
    if (this.#tool !== 'text' || target || this.#wasEditing) return
    this.#addText(scenePoint)
  }

  #addText(point: Point): void {
    const textbox = new Textbox('', { width: TEXTBOX_WIDTH, ...toTextboxProps(this.#textStyle) })
    textbox.setPositionByOrigin(point, 'center', 'center')
    textbox.setControlsVisibility({ mt: false, mb: false })
    this.#canvas.add(textbox)
    this.#canvas.setActiveObject(textbox)
    textbox.enterEditing()
  }

  #notifySelection(): void {
    const hasSelection = this.#canvas.getActiveObjects().length > 0
    const textbox = this.#activeTextbox
    this.#onSelectionChange?.(hasSelection ? { textStyle: textbox && fromTextbox(textbox) } : null)
  }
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
