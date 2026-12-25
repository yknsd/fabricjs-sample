import { stamps } from './stamps'
import {
  at,
  circlePath,
  easePressure,
  createRandom,
  smoothPath,
  toCenterline,
  toDabs,
  toPairs,
  walk,
  type Dab,
} from './stroke-path'
import type { BrushStyle, BrushType } from '../types'

/** 1 回の fill か stroke で描ける形。d は SVG のパス */
export interface Layer {
  d: string
  color: string
  /** 省略すると塗りつぶす */
  strokeWidth?: number
  opacity?: number
}

export interface StrokeShape extends BrushStyle {
  /** x と y を交互に並べた、通過点の座標。1 点以上 */
  points: readonly number[]
  /** 通過点ごとの筆圧（0〜1）。ペンで描いたときだけ持つ */
  pressures?: readonly number[]
  /** 乱数の種。同じ値なら、描き直しても同じ形になる */
  seed: number
}

interface Definition {
  render: (shape: StrokeShape) => Layer[]
  /** 通過点から形がはみ出す最大の距離（太さに対する比率） */
  reach: number
  /** 選んだ色に関係なく、決まった色で描く */
  isMulticolor?: boolean
  isStamp?: boolean
  texture?: Texture
}

/**
 * 模様が線の形ではなく、紙の上の位置で決まる描き味。
 * 途中から描き足しても同じ模様になるため、描いている間は伸びた部分だけを計算できる
 */
interface Texture {
  /** 模様の下に敷く線 */
  base: (shape: StrokeShape) => Layer[]
  pattern: (shape: StrokeShape) => Layer
}

function textured(reach: number, texture: Texture): Definition {
  const { base, pattern } = texture
  return { reach, texture, render: (shape) => [...base(shape), pattern(shape)] }
}

interface Graphite {
  /** 太さに対する、芯の半径の比率 */
  radius: number
  /** 中心と縁で、紙に色が付く割合 */
  core: number
  edge: number
  opacity: number
  /** 太さに対する、粒の大きさの比率 */
  grain: number
}

function graphite(reach: number, lead: Graphite): Definition {
  return textured(reach, {
    // 点の間が空いても線がつながって見えるように、薄く敷く
    // 筆圧があるときは、弱い所まで一様に塗られてしまうため敷かない
    base: ({ points, pressures, color, width }) =>
      pressures
        ? []
        : [
            {
              d: smoothPath(points),
              color,
              strokeWidth: width * lead.radius * 1.6,
              opacity: lead.opacity * 0.25,
            },
          ],
    pattern: (shape) => renderGraphite(shape, lead),
  })
}

function stamp(name: keyof typeof stamps): Definition {
  return { reach: 2.5, isStamp: true, render: (shape) => renderStamps(shape, stamps[name]) }
}

const definitions: Record<BrushType, Definition> = {
  pen: {
    reach: 0.5,
    render: ({ points, color, width }) => [{ d: smoothPath(points), color, strokeWidth: width }],
  },
  brush: {
    reach: 1,
    render: ({ points, pressures, color, width }) => [
      { d: taperedPath(toDabs(toPairs(points), width, pressures)), color },
    ],
  },
  marker: {
    reach: 1.25,
    render: ({ points, color, width }) => [
      { d: smoothPath(points), color, strokeWidth: width * 2.5, opacity: 0.4 },
    ],
  },
  'g-pen': { reach: 0.7, render: renderGPen },
  'mechanical-pencil': {
    reach: 0.2,
    render: ({ points, color, width }) => [
      { d: smoothPath(points), color, strokeWidth: width * 0.25, opacity: 0.85 },
    ],
  },
  pencil: graphite(0.6, { radius: 0.4, core: 0.85, edge: 0.35, opacity: 0.8, grain: 0.11 }),
  'soft-pencil': graphite(1.4, { radius: 1.1, core: 0.6, edge: 0.12, opacity: 0.5, grain: 0.11 }),
  screentone: textured(2, { base: () => [], pattern: renderScreentone }),
  calligraphy: { reach: 1, render: renderCalligraphy },
  crayon: graphite(1, { radius: 0.75, core: 0.85, edge: 0.6, opacity: 0.85, grain: 0.17 }),
  watercolor: { reach: 2, render: renderWatercolor },
  spray: { reach: 2.7, render: renderSpray },
  neon: {
    reach: 1.5,
    render: ({ points, color, width }) => {
      const d = smoothPath(points)
      return [
        { d, color, strokeWidth: width * 3, opacity: 0.15 },
        { d, color, strokeWidth: width * 2, opacity: 0.3 },
        { d, color, strokeWidth: width * 1.2 },
        { d, color: '#ffffff', strokeWidth: width * 0.5, opacity: 0.9 },
      ]
    },
  },
  dashed: { reach: 0.5, render: renderDashed },
  dotted: {
    reach: 0.6,
    render: ({ points, color, width }) => {
      let d = ''
      for (const { x, y } of walk(points, width * 2)) d += circlePath(x, y, width * 0.55)
      return [{ d, color }]
    },
  },
  double: { reach: 1, render: renderDouble },
  zigzag: { reach: 1.4, render: renderZigzag },
  grass: { reach: 3, render: renderGrass },
  rainbow: { reach: 0.75, isMulticolor: true, render: renderRainbow },
  confetti: { reach: 2.7, isMulticolor: true, render: renderConfetti },
  bubble: { reach: 2.7, render: renderBubbles },
  star: stamp('star'),
  heart: stamp('heart'),
  flower: stamp('flower'),
  leaf: stamp('leaf'),
  paw: stamp('paw'),
  note: stamp('note'),
  snow: stamp('snow'),
}

export function renderStroke(shape: StrokeShape): Layer[] {
  return definitions[shape.type].render(shape)
}

export function getTexture(type: BrushType): Texture | undefined {
  return definitions[type].texture
}

/** 画面に表示する名前 */
export function brushLabel(type: BrushType): string {
  return type.replace('-', ' ')
}

export function isStamp(type: BrushType): boolean {
  return definitions[type].isStamp ?? false
}

export function isMulticolor(type: BrushType): boolean {
  return definitions[type].isMulticolor ?? false
}

export function strokeReach({ type, width }: Pick<BrushStyle, 'type' | 'width'>): number {
  return definitions[type].reach * width
}

/** 場所ごとに太さが変わる線。円と四角形をつないで作る */
function taperedPath(dabs: Dab[]): string {
  let d = ''
  dabs.forEach(({ x, y, radius }, index) => {
    d += circlePath(x, y, radius)
    if (index === 0) return
    const { x: px, y: py, radius: pr } = dabs[index - 1]
    const distance = Math.hypot(x - px, y - py)
    if (distance === 0) return
    const nx = -(y - py) / distance
    const ny = (x - px) / distance
    // 円と同じ向きに回る順で結ぶ。逆向きだと、重なった部分が抜ける
    d +=
      `M${at(px - nx * pr, py - ny * pr)}L${at(x - nx * radius, y - ny * radius)}` +
      `L${at(x + nx * radius, y + ny * radius)}L${at(px + nx * pr, py + ny * pr)}Z`
  })
  return d
}

function renderSpray({ points, color, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  let d = ''
  for (const { x, y } of walk(points, Math.max(width * 0.5, 2))) {
    for (let i = 0; i < 14; i++) {
      const angle = random() * Math.PI * 2
      // 中心ほど濃くする
      const distance = random() * random() * width * 2.5
      const dot = Math.max(width * 0.07, 0.6) * (0.5 + random())
      d += circlePath(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, dot)
    }
  }
  return [{ d, color, opacity: 0.8 }]
}

function renderRainbow({ points, width }: StrokeShape): Layer[] {
  const layers: Layer[] = []
  let previous: { x: number; y: number } | undefined
  for (const { x, y, distance } of walk(points, 3)) {
    const from = previous ?? { x: x - 0.1, y }
    layers.push({
      d: `M${at(from.x, from.y)}L${at(x, y)}`,
      color: `hsl(${String(Math.round(distance * 0.9) % 360)} 90% 60%)`,
      strokeWidth: width * 1.5,
    })
    previous = { x, y }
  }
  return layers
}

/** 漫画のペン。強弱に加えて、線の始まりと終わりを細くする（入り抜き） */
function renderGPen({ points, pressures, color, width }: StrokeShape): Layer[] {
  const dabs = toDabs(toPairs(points), width, pressures)
  if (pressures) {
    // 入り抜きは、筆圧の変化に任せる
    return [{ d: taperedPath(dabs.map((dab) => ({ ...dab, radius: dab.radius * 0.7 }))), color }]
  }
  let total = 0
  const distances = dabs.map(({ x, y }, index) => {
    if (index > 0) total += Math.hypot(x - dabs[index - 1].x, y - dabs[index - 1].y)
    return total
  })
  const taper = Math.min(total * 0.4, width * 6)
  const shaped = dabs.map((dab, index) => {
    const fromEnd = Math.min(distances[index], total - distances[index])
    const ratio = taper === 0 ? 1 : Math.min(fromEnd / taper, 1)
    return { ...dab, radius: dab.radius * 0.65 * (0.1 + 0.9 * Math.sin((ratio * Math.PI) / 2)) }
  })
  return [{ d: taperedPath(shaped), color }]
}

/** 格子の位置だけで決まる、0 以上 1 未満の値 */
function hashCell(column: number, row: number): number {
  let h = Math.imul(column, 374761393) ^ Math.imul(row, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** 格子の番号を、重複の判定に使う 1 つの数にまとめる */
const cellKey = (column: number, row: number) => row * 0x100000 + column

/** 紙の凹凸に付く、鉛筆やクレヨンの粉。重ねて塗っても、同じ所が白く残る */
function renderGraphite(shape: StrokeShape, lead: Graphite): Layer {
  const { points, pressures, color, width } = shape
  const grain = Math.max(width * lead.grain, 0.9)
  const drawn = new Set<number>()
  let d = ''
  const step = Math.max(width * lead.radius * 0.4, 1)
  for (const { x, y, pressure } of walk(points, step, pressures)) {
    const force = pressure === undefined ? null : easePressure(pressure)
    const radius = width * lead.radius * (force === null ? 1 : 0.6 + 0.5 * force)
    const density = force === null ? 1 : 0.1 + 1.2 * force
    const core = lead.core * density
    const edge = lead.edge * density
    const lastRow = Math.floor((y + radius) / grain)
    const lastColumn = Math.floor((x + radius) / grain)
    for (let row = Math.ceil((y - radius) / grain); row <= lastRow; row++) {
      for (let column = Math.ceil((x - radius) / grain); column <= lastColumn; column++) {
        const roughness = hashCell(column, row)
        if (roughness > core) continue
        const distance = Math.hypot(column * grain - x, row * grain - y) / radius
        if (distance > 1 || roughness > core + (edge - core) * distance) continue
        const key = cellKey(column, row)
        if (drawn.has(key)) continue
        drawn.add(key)
        // 格子の並びが見えないように、少しずらす
        const offsetX = (hashCell(row, column) - 0.5) * grain
        const offsetY = (roughness - 0.5) * grain
        d += `M${at(column * grain + offsetX, row * grain + offsetY)}h.1`
      }
    }
  }
  return { d, color, strokeWidth: grain * 1.15, opacity: lead.opacity }
}

/** 斜め 45 度に並ぶ網点。並びは位置で決まるため、重ねて塗ってもずれない */
function renderScreentone({ points, color, width }: StrokeShape): Layer {
  const pitch = Math.min(width * 0.6, 7)
  const dot = pitch * 0.3
  const radius = width * 2 - dot
  // 45 度の網点は、1 行おきに半分ずらした格子と同じ
  const rowHeight = pitch * Math.SQRT1_2
  const columnWidth = pitch * Math.SQRT2
  const drawn = new Set<number>()
  let d = ''
  for (const { x, y } of walk(points, Math.max(width * 0.4, 1))) {
    for (let row = Math.ceil((y - radius) / rowHeight); row * rowHeight <= y + radius; row++) {
      const shift = row % 2 === 0 ? 0 : 0.5
      const first = Math.ceil((x - radius) / columnWidth - shift)
      for (let column = first; (column + shift) * columnWidth <= x + radius; column++) {
        const dotX = (column + shift) * columnWidth
        const dotY = row * rowHeight
        const key = cellKey(column, row)
        if (drawn.has(key) || Math.hypot(dotX - x, dotY - y) > radius) continue
        drawn.add(key)
        d += circlePath(dotX, dotY, dot)
      }
    }
  }
  return { d, color }
}

/** 斜めに持った平らなペン先。動かす向きで太さが変わる */
function renderCalligraphy({ points, color, width }: StrokeShape): Layer[] {
  const nx = width * 0.65
  const ny = -width * 0.65
  let previous: { x: number; y: number } | undefined
  let d = ''
  for (const { x, y } of toCenterline(points, width)) {
    // 真横に動かしても線が消えないように、ペン先に厚みを持たせる
    const from = previous ?? { x: x - width * 0.12, y: y - width * 0.12 }
    const corners = [
      at(from.x - nx, from.y - ny),
      at(x - nx, y - ny),
      at(x + nx, y + ny),
      at(from.x + nx, from.y + ny),
    ]
    // 向きをそろえないと、重なった部分が抜ける
    if ((x - from.x) * ny - (y - from.y) * nx < 0) corners.reverse()
    d += `M${corners.join('L')}Z`
    previous = { x, y }
  }
  return [
    { d, color },
    { d, color, strokeWidth: width * 0.2 },
  ]
}

function renderWatercolor({ points, color, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  const offset = () => (random() - 0.5) * width * 0.8
  const washes = [3, 2.5, 1.9, 1.2].map((ratio) => ({ ratio, line: [] as number[] }))
  for (const [x, y] of toPairs(points)) {
    for (const { line } of washes) line.push(x + offset(), y + offset())
  }
  return washes.map(({ ratio, line }) => ({
    d: smoothPath(line),
    color,
    strokeWidth: width * ratio,
    opacity: 0.16,
  }))
}

function renderDashed({ points, color, width }: StrokeShape): Layer[] {
  const step = Math.max(width * 0.7, 2)
  let index = 0
  let d = ''
  for (const { x, y } of walk(points, step)) {
    const phase = index++ % 7
    if (phase === 0) d += `M${at(x, y)}l0.1 0`
    else if (phase <= 3) d += `L${at(x, y)}`
  }
  return [{ d, color, strokeWidth: width }]
}

function renderDouble({ points, color, width }: StrokeShape): Layer[] {
  const line = toCenterline(points, width)
  const d = [-0.7, 0.7]
    .map((side) => {
      const offset = side * width
      const path = line.map(({ x, y, nx, ny }) => at(x + nx * offset, y + ny * offset))
      return `M${path.join('L')}l0.1 0`
    })
    .join('')
  return [{ d, color, strokeWidth: width * 0.5 }]
}

function renderZigzag({ points, color, width }: StrokeShape): Layer[] {
  let previous: { x: number; y: number } | undefined
  let side = 1
  let d = ''
  for (const { x, y } of walk(points, width * 1.2)) {
    if (previous) {
      const distance = Math.hypot(x - previous.x, y - previous.y) || 1
      const offset = (side * width) / distance
      d += `L${at(x - (y - previous.y) * offset, y + (x - previous.x) * offset)}`
      side = -side
    } else {
      d = `M${at(x, y)}l0.1 0`
    }
    previous = { x, y }
  }
  return [{ d, color, strokeWidth: width * 0.45 }]
}

function renderGrass({ points, color, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  const blades = ['', '']
  let index = 0
  for (const { x, y } of walk(points, Math.max(width * 0.35, 2))) {
    const height = width * (1.4 + random() * 1.4)
    const lean = (random() - 0.5) * width * 1.6
    const half = width * 0.16
    blades[index++ % 2] +=
      `M${at(x - half, y)}Q${at(x - half, y - height * 0.6)} ${at(x + lean, y - height)}` +
      `Q${at(x + half, y - height * 0.6)} ${at(x + half, y)}Z`
  }
  // 濃さを 2 段階にして、重なりを見せる
  return blades.filter(Boolean).map((d, i) => ({ d, color, opacity: i === 0 ? 0.6 : 1 }))
}

const CONFETTI_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7']

function renderConfetti({ points, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  const paths = CONFETTI_COLORS.map((color) => ({ color, d: '' }))
  for (const { x, y } of walk(points, width)) {
    for (let i = 0; i < 2; i++) {
      const centerX = x + (random() - 0.5) * width * 4
      const centerY = y + (random() - 0.5) * width * 4
      const angle = random() * Math.PI
      const path = paths[Math.floor(random() * paths.length)]
      const corner = (px: number, py: number) =>
        at(
          centerX + (px * Math.cos(angle) - py * Math.sin(angle)) * width,
          centerY + (px * Math.sin(angle) + py * Math.cos(angle)) * width,
        )
      path.d += `M${corner(-0.4, -0.2)}L${corner(0.4, -0.2)}L${corner(0.4, 0.2)}L${corner(-0.4, 0.2)}Z`
    }
  }
  return paths.filter(({ d }) => d)
}

function renderBubbles({ points, color, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  let bubbles = ''
  let highlights = ''
  for (const { x, y } of walk(points, width * 1.8)) {
    const radius = width * (0.4 + random() * 0.9)
    const centerX = x + (random() - 0.5) * width * 2
    const centerY = y + (random() - 0.5) * width * 2
    bubbles += circlePath(centerX, centerY, radius)
    highlights += circlePath(centerX - radius * 0.35, centerY - radius * 0.35, radius * 0.18)
  }
  return [
    { d: bubbles, color, opacity: 0.2 },
    { d: bubbles, color, strokeWidth: width * 0.14 },
    { d: highlights, color },
  ]
}

function renderStamps(
  { points, color, width, seed }: StrokeShape,
  createLayers: (typeof stamps)[keyof typeof stamps],
): Layer[] {
  const random = createRandom(seed)
  const layers: Layer[] = []
  for (const { x, y } of walk(points, width * 5)) {
    const radius = width * (1.6 + random() * 0.8)
    const angle = (random() - 0.5) * 0.9
    layers.push(...createLayers({ x, y, radius, angle }).map((layer) => ({ color, ...layer })))
  }
  return layers
}
