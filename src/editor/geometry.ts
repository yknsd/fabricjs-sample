export interface Size {
  width: number
  height: number
}

/** 縦横比を保ったまま、長辺が min〜max に収まる倍率を返す */
export function fitScale({ width, height }: Size, { min = 0, max }: { min?: number; max: number }) {
  const longest = Math.max(width, height)
  return Math.min(Math.max(longest, min), max) / longest
}
