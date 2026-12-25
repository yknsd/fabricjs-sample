export interface Swatch {
  name: string
  color: string
}

const WHITE = '#ffffff'
const BLACK = '#171717'

/** 色相の順に並べる。priority が小さい色から、幅に応じて表示する */
const HUES = [
  { name: 'Red', color: '#ef4444', priority: 1 },
  { name: 'Orange', color: '#f97316', priority: 5 },
  { name: 'Amber', color: '#f59e0b', priority: 13 },
  { name: 'Yellow', color: '#facc15', priority: 2 },
  { name: 'Lime', color: '#84cc16', priority: 11 },
  { name: 'Green', color: '#22c55e', priority: 3 },
  { name: 'Teal', color: '#14b8a6', priority: 12 },
  { name: 'Cyan', color: '#06b6d4', priority: 14 },
  { name: 'Sky', color: '#38bdf8', priority: 9 },
  { name: 'Blue', color: '#3b82f6', priority: 4 },
  { name: 'Indigo', color: '#6366f1', priority: 15 },
  { name: 'Purple', color: '#a855f7', priority: 7 },
  { name: 'Magenta', color: '#d946ef', priority: 16 },
  { name: 'Pink', color: '#ec4899', priority: 6 },
  { name: 'Peach', color: '#fbbf91', priority: 10 },
  { name: 'Brown', color: '#92603a', priority: 8 },
]

export const MAX_COLUMNS = HUES.length + 1
export const MAX_ROWS = 14

/**
 * 列が色相、行が濃淡の一覧を、左上から順に返す。
 * 先頭の列は白から黒。1 行しか入らないときは、白と黒を横に並べる
 */
export function createPalette(columns: number, rows: number): Swatch[] {
  if (rows <= 1) {
    return [
      { name: 'White', color: WHITE },
      { name: 'Black', color: BLACK },
      ...pickHues(columns - 2),
    ]
  }

  const hues = pickHues(columns - 1)
  const base = Math.floor((rows - 1) / 2)
  return Array.from({ length: rows }, (_, row) => [
    neutral(row / (rows - 1)),
    ...hues.map((hue) => shade(hue, row, base, rows)),
  ]).flat()
}

function pickHues(count: number): Swatch[] {
  return HUES.filter(({ priority }) => priority <= count)
}

function neutral(ratio: number): Swatch {
  if (ratio === 0) return { name: 'White', color: WHITE }
  if (ratio === 1) return { name: 'Black', color: BLACK }
  return { name: `Gray ${percent(ratio)}`, color: mix(WHITE, BLACK, ratio) }
}

/** base の行を元の色とし、上ほど明るく、下ほど暗くする */
function shade({ name, color }: Swatch, row: number, base: number, rows: number): Swatch {
  if (row === base) return { name, color }
  if (row < base) {
    const ratio = ((base - row) / (base + 1)) * 0.9
    return { name: `${name}, ${percent(ratio)} lighter`, color: mix(color, WHITE, ratio) }
  }
  const ratio = ((row - base) / (rows - base)) * 0.85
  return { name: `${name}, ${percent(ratio)} darker`, color: mix(color, BLACK, ratio) }
}

const percent = (ratio: number) => `${String(Math.round(ratio * 100))}%`

function mix(from: string, to: string, ratio: number): string {
  const channels = [1, 3, 5].map((index) => {
    const start = Number.parseInt(from.slice(index, index + 2), 16)
    const end = Number.parseInt(to.slice(index, index + 2), 16)
    return Math.round(start + (end - start) * ratio)
      .toString(16)
      .padStart(2, '0')
  })
  return `#${channels.join('')}`
}
