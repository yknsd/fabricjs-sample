import { circlePath, at } from './stroke-path'

interface Placement {
  x: number
  y: number
  radius: number
  angle: number
}

/** color を省略すると、ブラシの色で描く */
interface StampLayer {
  d: string
  color?: string
  strokeWidth?: number
}

/** 半径 1 の座標で書いた形を、指定の位置・大きさ・角度に置く */
function place({ x, y, radius, angle }: Placement) {
  const cos = Math.cos(angle) * radius
  const sin = Math.sin(angle) * radius
  const position = (px: number, py: number) =>
    [x + px * cos - py * sin, y + px * sin + py * cos] as const
  return {
    p: (px: number, py: number) => at(...position(px, py)),
    circle: (px: number, py: number, r: number) => circlePath(...position(px, py), r * radius),
  }
}

/** 中心から等しい角度で並ぶ、count 個の向き */
function directions(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const direction = (i * Math.PI * 2) / count - Math.PI / 2
    return { x: Math.cos(direction), y: Math.sin(direction) }
  })
}

export const stamps = {
  star: (placement) => {
    const { p } = place(placement)
    const corners = directions(10).map(({ x, y }, i) => {
      const distance = i % 2 === 0 ? 1 : 0.48
      return p(x * distance, y * distance)
    })
    return [{ d: `M${corners.join('L')}Z` }]
  },

  heart: (placement) => {
    const { p } = place(placement)
    return [
      {
        d:
          `M${p(0, 0.85)}C${p(-1.5, -0.1)} ${p(-0.75, -1.15)} ${p(0, -0.4)}` +
          `C${p(0.75, -1.15)} ${p(1.5, -0.1)} ${p(0, 0.85)}Z`,
      },
    ]
  },

  flower: (placement) => {
    const { circle } = place(placement)
    const petals = directions(5).map(({ x, y }) => circle(x * 0.56, y * 0.56, 0.42))
    return [
      { d: petals.join('') + circle(0, 0, 0.35) },
      { d: circle(0, 0, 0.27), color: '#fef3c7' },
    ]
  },

  leaf: (placement) => {
    const { p } = place(placement)
    return [
      {
        d:
          `M${p(0, -0.95)}C${p(0.85, -0.35)} ${p(0.6, 0.5)} ${p(0, 0.6)}` +
          `C${p(-0.6, 0.5)} ${p(-0.85, -0.35)} ${p(0, -0.95)}Z`,
      },
      { d: `M${p(0, 0.5)}L${p(0, 0.9)}`, strokeWidth: placement.radius * 0.12 },
      {
        d: `M${p(0, -0.5)}L${p(0, 0.45)}`,
        color: '#ffffff',
        strokeWidth: placement.radius * 0.07,
      },
    ]
  },

  paw: (placement) => {
    const { p, circle } = place(placement)
    const pad =
      `M${p(0, -0.1)}C${p(0.45, -0.1)} ${p(0.75, 0.8)} ${p(0.35, 0.85)}` +
      `C${p(0.15, 0.85)} ${p(0.1, 0.75)} ${p(0, 0.75)}` +
      `C${p(-0.1, 0.75)} ${p(-0.15, 0.85)} ${p(-0.35, 0.85)}` +
      `C${p(-0.75, 0.8)} ${p(-0.45, -0.1)} ${p(0, -0.1)}Z`
    const toes = [
      circle(-0.7, -0.05, 0.2),
      circle(-0.28, -0.52, 0.23),
      circle(0.28, -0.52, 0.23),
      circle(0.7, -0.05, 0.2),
    ]
    return [{ d: pad + toes.join('') }]
  },

  note: (placement) => {
    const { p, circle } = place(placement)
    return [
      { d: circle(-0.28, 0.6, 0.3) },
      {
        d: `M${p(-0.06, 0.6)}L${p(-0.06, -0.8)}C${p(0.05, -0.35)} ${p(0.65, -0.35)} ${p(0.4, 0.15)}`,
        strokeWidth: placement.radius * 0.16,
      },
    ]
  },

  snow: (placement) => {
    const { p } = place(placement)
    const arms = directions(6).map(({ x, y }) => {
      // 枝は、腕の途中から左右に 60 度開く
      const branch = (sign: number) => {
        const branchX = x * 0.5 - sign * y * 0.866
        const branchY = y * 0.5 + sign * x * 0.866
        return `M${p(x * 0.5, y * 0.5)}L${p(x * 0.5 + branchX * 0.3, y * 0.5 + branchY * 0.3)}`
      }
      return `M${p(0, 0)}L${p(x * 0.92, y * 0.92)}${branch(1)}${branch(-1)}`
    })
    return [{ d: arms.join(''), strokeWidth: placement.radius * 0.13 }]
  },
} satisfies Record<string, (placement: Placement) => StampLayer[]>
