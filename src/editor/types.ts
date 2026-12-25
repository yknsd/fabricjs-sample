export const TOOLS = ['select', 'pan', 'draw', 'erase', 'text', 'filter'] as const
export type Tool = (typeof TOOLS)[number]

export const TEXT_ALIGNS = ['left', 'center', 'right'] as const
export type TextAlign = (typeof TEXT_ALIGNS)[number]

export interface TextStyle {
  color: string
  fontFamily: string
  fontSize: number
  bold: boolean
  italic: boolean
  underline: boolean
  strikethrough: boolean
  align: TextAlign
}

export const BRUSH_TYPES = [
  'pen',
  'g-pen',
  'mechanical-pencil',
  'pencil',
  'soft-pencil',
  'brush',
  'calligraphy',
  'marker',
  'crayon',
  'watercolor',
  'spray',
  'screentone',
  'neon',
  'dashed',
  'dotted',
  'double',
  'zigzag',
  'grass',
  'rainbow',
  'confetti',
  'bubble',
  'star',
  'heart',
  'flower',
  'leaf',
  'paw',
  'note',
  'snow',
] as const
export type BrushType = (typeof BRUSH_TYPES)[number]

export interface BrushStyle {
  type: BrushType
  color: string
  width: number
}

export type Selection =
  { kind: 'text'; style: TextStyle } | { kind: 'stroke'; style: BrushStyle } | { kind: 'multiple' }

export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export const EXPORT_FORMATS = ['jpeg', 'png', 'svg', 'json'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export const FILTER_NAMES = [
  'none',
  'vivid',
  'warm',
  'cool',
  'faded',
  'vintage',
  'sepia',
  'grayscale',
  'noir',
  'duotone',
  'invert',
  'manga',
  'sketch',
  'comic',
  'poster',
  'halftone',
  'painting',
  'blur',
  'noise',
  'pixelate',
] as const
export type FilterName = (typeof FILTER_NAMES)[number]
