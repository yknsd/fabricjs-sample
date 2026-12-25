export interface Pinch {
  x: number
  y: number
  distance: number
}

interface TouchPoint {
  clientX: number
  clientY: number
}

/** 2 本の指の中点と間隔を、origin からの座標で返す */
export function measurePinch(a: TouchPoint, b: TouchPoint, origin: { left: number; top: number }) {
  return {
    x: (a.clientX + b.clientX) / 2 - origin.left,
    y: (a.clientY + b.clientY) / 2 - origin.top,
    // 指が重なったときに、倍率が無限大になるのを防ぐ
    distance: Math.max(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), 1),
  } satisfies Pinch
}
