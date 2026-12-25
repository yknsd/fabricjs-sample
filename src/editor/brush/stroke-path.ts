import { clamp } from '../geometry'

/** mulberry32 */
export function createRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (value: number) => Math.round(value * 100) / 100
export const at = (x: number, y: number) => `${String(round(x))} ${String(round(y))}`

export type Pair = [number, number]

export function toPairs(points: readonly number[]): Pair[] {
  const pairs: Pair[] = []
  for (let i = 0; i + 1 < points.length; i += 2) pairs.push([points[i] ?? 0, points[i + 1] ?? 0])
  return pairs
}

export function smoothPath(points: readonly number[]): string {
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

export function circlePath(x: number, y: number, radius: number): string {
  const r = String(round(Math.max(radius, 0.3)))
  const diameter = String(round(Math.max(radius, 0.3) * 2))
  return `M${at(x - radius, y)}a${r} ${r} 0 1 1 ${diameter} 0a${r} ${r} 0 1 1 -${diameter} 0Z`
}

export interface Dab {
  x: number
  y: number
  radius: number
}

/** 弱く触れたときも線が出るように、筆圧の弱い側を持ち上げる */
export const easePressure = (pressure: number) => pressure ** 0.7

/** 筆圧か、点の間隔（＝動かした速さ）から太さを決め、曲線になるように間を補う */
export function toDabs(pairs: Pair[], width: number, pressures?: readonly number[]): Dab[] {
  const nodes: Dab[] = []
  for (const [index, [x, y]] of pairs.entries()) {
    const previous = nodes.at(-1)
    if (pressures) {
      const target = width * (0.08 + 0.92 * easePressure(pressures[index] ?? 0))
      const radius = previous ? (previous.radius + target) / 2 : target
      nodes.push({ x, y, radius })
      continue
    }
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

/** 線の上を一定の間隔で進み、各位置と始点からの距離、筆圧を返す。筆圧がなければ undefined */
export function* walk(points: readonly number[], step: number, pressures?: readonly number[]) {
  const [first, ...rest] = toPairs(points) as [Pair, ...Pair[]]
  let [x, y] = first
  yield { x, y, distance: 0, pressure: pressures?.[0] }

  let travelled = 0
  let next = step
  for (const [index, [nextX, nextY]] of rest.entries()) {
    const from = pressures?.[index] ?? 0
    const to = pressures?.[index + 1] ?? from
    const length = Math.hypot(nextX - x, nextY - y)
    while (length > 0 && next <= travelled + length) {
      const ratio = (next - travelled) / length
      yield {
        x: x + (nextX - x) * ratio,
        y: y + (nextY - y) * ratio,
        distance: next,
        pressure: pressures && from + (to - from) * ratio,
      }
      next += step
    }
    travelled += length
    x = nextX
    y = nextY
  }
}

interface CenterPoint {
  x: number
  y: number
  /** 進む向きに対して垂直な、長さ 1 のベクトル */
  nx: number
  ny: number
}

/** なめらかにした中心線の点と、その向き */
export function toCenterline(points: readonly number[], width: number): CenterPoint[] {
  const line: CenterPoint[] = []
  for (const { x, y } of toDabs(toPairs(points), width)) {
    const previous = line.at(-1)
    if (!previous) {
      line.push({ x, y, nx: 0, ny: 1 })
      continue
    }
    const distance = Math.hypot(x - previous.x, y - previous.y)
    if (distance === 0) continue
    const normal = { nx: -(y - previous.y) / distance, ny: (x - previous.x) / distance }
    if (line.length === 1) Object.assign(previous, normal)
    line.push({ x, y, ...normal })
  }
  return line
}
