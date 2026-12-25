export const TOOLS = ['filter', 'text', 'draw', 'export'] as const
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

export interface BrushStyle {
  color: string
  width: number
}

export const EXPORT_FORMATS = ['jpeg', 'png', 'svg', 'json'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]
