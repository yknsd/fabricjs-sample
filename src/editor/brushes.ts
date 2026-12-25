import { clamp } from './geometry'
import type { BrushStyle, BrushType } from './types'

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
  /** 乱数の種。同じ値なら、描き直しても同じ形になる */
  seed: number
}

interface Definition {
  render: (shape: StrokeShape) => Layer[]
  /** 通過点から形がはみ出す最大の距離（太さに対する比率） */
  reach: number
}

const definitions: Record<BrushType, Definition> = {
  pen: {
    reach: 0.5,
    render: ({ points, color, width }) => [{ d: smoothPath(points), color, strokeWidth: width }],
  },
  brush: {
    reach: 1,
    render: ({ points, color, width }) => [{ d: taperedPath(points, width), color }],
  },
  marker: {
    reach: 1.25,
    render: ({ points, color, width }) => [
      { d: smoothPath(points), color, strokeWidth: width * 2.5, opacity: 0.4 },
    ],
  },
  crayon: { reach: 1.2, render: renderCrayon },
  spray: { reach: 2.7, render: renderSpray },
  rainbow: { reach: 0.75, render: renderRainbow },
  star: { reach: 2.5, render: (shape) => renderStamps(shape, starPath) },
  heart: { reach: 2.5, render: (shape) => renderStamps(shape, heartPath) },
}

export function renderStroke(shape: StrokeShape): Layer[] {
  return definitions[shape.type].render(shape)
}

export function strokeReach({ type, width }: Pick<BrushStyle, 'type' | 'width'>): number {
  return definitions[type].reach * width
}

/** mulberry32 */
function createRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (value: number) => Math.round(value * 100) / 100
const at = (x: number, y: number) => `${String(round(x))} ${String(round(y))}`

type Pair = [number, number]

function toPairs(points: readonly number[]): Pair[] {
  const pairs: Pair[] = []
  for (let i = 0; i + 1 < points.length; i += 2) pairs.push([points[i] ?? 0, points[i + 1] ?? 0])
  return pairs
}

function smoothPath(points: readonly number[]): string {
  const [first, ...rest] = toPairs(points) as [Pair, ...Pair[]]
  const last = rest.at(-1)
  // 長さが 0 の線は、端が丸くても描かれない
  if (!last) return `M${at(...first)}l0.1 0`

  let d = `M${at(...first)}`
  let [x, y] = first
  for (const [nextX, nextY] of rest) {
    d += `Q${at(x, y)} ${at((x + nextX) / 2, (y + nextY) / 2)}`
    x = nextX
    y = nextY
  }
  return `${d}L${at(...last)}`
}

function circlePath(x: number, y: number, radius: number): string {
  const r = String(round(Math.max(radius, 0.3)))
  const diameter = String(round(Math.max(radius, 0.3) * 2))
  return `M${at(x - radius, y)}a${r} ${r} 0 1 1 ${diameter} 0a${r} ${r} 0 1 1 -${diameter} 0Z`
}

interface Dab {
  x: number
  y: number
  radius: number
}

/** 速く動かすほど細くなる筆の線。中心線を細かく分け、円と四角形をつないで作る */
function taperedPath(points: readonly number[], width: number): string {
  const dabs = toDabs(toPairs(points), width)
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

/** 点の間隔（＝動かした速さ）から太さを決め、曲線になるように間を補う */
function toDabs(pairs: Pair[], width: number): Dab[] {
  const nodes: Dab[] = []
  for (const [x, y] of pairs) {
    const previous = nodes.at(-1)
    const speed = previous ? Math.hypot(x - previous.x, y - previous.y) : 0
    const target = width * clamp(1 - speed / 45, 0.25, 1)
    const radius = previous ? previous.radius + (target - previous.radius) * 0.2 : width * 0.7
    nodes.push({ x, y, radius })
  }

  const dabs: Dab[] = []
  nodes.forEach((node, index) => {
    const start = middle(nodes[index - 1] ?? node, node)
    const end = middle(node, nodes[index + 1] ?? node)
    const steps = Math.ceil(
      (Math.hypot(node.x - start.x, node.y - start.y) +
        Math.hypot(end.x - node.x, end.y - node.y)) /
        Math.max(width * 0.3, 2),
    )
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps
      const mix = (key: keyof Dab) =>
        (1 - t) ** 2 * start[key] + 2 * (1 - t) * t * node[key] + t ** 2 * end[key]
      dabs.push({ x: mix('x'), y: mix('y'), radius: mix('radius') })
    }
  })
  return dabs
}

function middle(a: Dab, b: Dab): Dab {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, radius: (a.radius + b.radius) / 2 }
}

/** 線の上を一定の間隔で進み、各位置と始点からの距離を返す */
function* walk(points: readonly number[], step: number) {
  const [first, ...rest] = toPairs(points) as [Pair, ...Pair[]]
  let [x, y] = first
  yield { x, y, distance: 0 }

  let travelled = 0
  let next = step
  for (const [nextX, nextY] of rest) {
    const length = Math.hypot(nextX - x, nextY - y)
    while (length > 0 && next <= travelled + length) {
      const ratio = (next - travelled) / length
      yield { x: x + (nextX - x) * ratio, y: y + (nextY - y) * ratio, distance: next }
      next += step
    }
    travelled += length
    x = nextX
    y = nextY
  }
}

function renderCrayon({ points, color, width, seed }: StrokeShape): Layer[] {
  const random = createRandom(seed)
  const grain = Math.max(width * 0.14, 0.8)
  let d = ''
  for (const { x, y } of walk(points, Math.max(width * 0.2, 1.5))) {
    for (let i = 0; i < 7; i++) {
      const offsetX = (random() * 2 - 1) * width * 0.75
      const offsetY = (random() * 2 - 1) * width * 0.75
      const isInside = Math.hypot(offsetX, offsetY) <= width * 0.75
      const angle = random() * Math.PI
      if (!isInside) continue
      d += `M${at(x + offsetX, y + offsetY)}l${at(Math.cos(angle) * grain, Math.sin(angle) * grain)}`
    }
  }
  return [
    { d: smoothPath(points), color, strokeWidth: width * 1.2, opacity: 0.3 },
    { d, color, strokeWidth: grain, opacity: 0.85 },
  ]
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
  for (const { x, y, distance } of walk(points, Math.max(width * 0.4, 4))) {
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

function renderStamps(
  { points, color, width, seed }: StrokeShape,
  createPath: (x: number, y: number, radius: number, angle: number) => string,
): Layer[] {
  const random = createRandom(seed)
  let d = ''
  for (const { x, y } of walk(points, width * 5)) {
    d += createPath(x, y, width * (1.6 + random() * 0.8), (random() - 0.5) * 0.9)
  }
  return [{ d, color }]
}

function starPath(x: number, y: number, radius: number, angle: number): string {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const distance = i % 2 === 0 ? radius : radius * 0.48
    const direction = angle - Math.PI / 2 + (i * Math.PI) / 5
    return at(x + Math.cos(direction) * distance, y + Math.sin(direction) * distance)
  })
  return `M${corners.join('L')}Z`
}

function heartPath(x: number, y: number, radius: number, angle: number): string {
  const cos = Math.cos(angle) * radius
  const sin = Math.sin(angle) * radius
  const p = (px: number, py: number) => at(x + px * cos - py * sin, y + px * sin + py * cos)
  return (
    `M${p(0, 0.85)}C${p(-1.5, -0.1)} ${p(-0.75, -1.15)} ${p(0, -0.4)}` +
    `C${p(0.75, -1.15)} ${p(1.5, -0.1)} ${p(0, 0.85)}Z`
  )
}
