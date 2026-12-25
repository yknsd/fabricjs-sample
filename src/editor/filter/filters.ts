import {
  FabricImage,
  filters,
  getFilterBackend,
  setFilterBackend,
  WebGLFilterBackend,
} from 'fabric'

import { scaleToEdge, type Size } from '../geometry'
import { Comic, Halftone, Manga, Painting, Poster, Sketch } from './shader-filters'
import { FILTER_NAMES, type FilterName } from '../types'

type AnyFilter = InstanceType<(typeof filters)['BaseFilter']>

/** 赤・緑・青に掛ける倍率と、加える明るさ */
function tint(scale: [number, number, number], offset: [number, number, number]) {
  const [r, g, b] = scale
  const [x, y, z] = offset
  return new filters.ColorMatrix({
    matrix: [r, 0, 0, 0, x, 0, g, 0, 0, y, 0, 0, b, 0, z, 0, 0, 0, 1, 0],
  })
}

/** 画像の大きさによらず、同じ粗さに見えるようにする */
const unit = ({ width, height }: Size) => Math.max(1, Math.max(width, height) / 1000)

const factories: Record<FilterName, (size: Size) => AnyFilter[]> = {
  none: () => [],
  vivid: () => [
    new filters.Saturation({ saturation: 0.45 }),
    new filters.Contrast({ contrast: 0.12 }),
  ],
  warm: () => [tint([1.12, 1, 0.74], [0.06, 0.02, 0])],
  cool: () => [tint([0.88, 1, 1.12], [0, 0.01, 0.03])],
  faded: () => [
    new filters.Saturation({ saturation: -0.3 }),
    tint([0.72, 0.72, 0.7], [0.19, 0.18, 0.2]),
  ],
  vintage: () => [new filters.Vintage()],
  sepia: () => [new filters.Sepia()],
  grayscale: () => [new filters.Grayscale()],
  noir: () => [new filters.Grayscale(), new filters.Contrast({ contrast: 0.4 })],
  // 暗い所を紺、明るい所を淡い橙にする
  duotone: () => [
    new filters.Grayscale(),
    new filters.Contrast({ contrast: 0.2 }),
    tint([0.9, 0.72, 0.2], [0.1, 0.06, 0.42]),
  ],
  invert: () => [new filters.Invert()],
  manga: (size) => [new Manga({ size: unit(size) })],
  sketch: (size) => [new Sketch({ size: unit(size) })],
  comic: (size) => [new Comic({ size: unit(size) })],
  poster: () => [new Poster()],
  halftone: (size) => [new Halftone({ size: unit(size) })],
  painting: (size) => [new Painting({ size: unit(size) })],
  blur: () => [new filters.Blur({ blur: 0.08 })],
  noise: () => [new filters.Noise({ noise: 200 })],
  pixelate: (size) => [
    new filters.Pixelate({ blocksize: Math.max(2, Math.round(unit(size) * 20)) }),
  ],
}

export function createFilters(name: FilterName, size: Size): AnyFilter[] {
  return factories[name](size)
}

const THUMBNAIL_EDGE = 160

let thumbnailBackend: WebGLFilterBackend | undefined

/**
 * 既定の作業領域（4096px 四方）は、結果を取り出すたびに全体が転送され、GPU が遅いと画面が止まる。
 * 小さい画像だけを扱う間は、小さい作業領域に切り替える
 */
function withThumbnailBackend<T>(run: () => T): T {
  const original = getFilterBackend()
  if (!(original instanceof WebGLFilterBackend)) return run()
  thumbnailBackend ??= new WebGLFilterBackend({ tileSize: THUMBNAIL_EDGE })
  setFilterBackend(thumbnailBackend)
  try {
    return run()
  } finally {
    setFilterBackend(original)
  }
}

export function createFilterThumbnails(source: HTMLCanvasElement): Record<FilterName, string> {
  const scale = Math.min(1, scaleToEdge(source, THUMBNAIL_EDGE))
  const small = document.createElement('canvas')
  small.width = Math.max(1, Math.round(source.width * scale))
  small.height = Math.max(1, Math.round(source.height * scale))
  small.getContext('2d')?.drawImage(source, 0, 0, small.width, small.height)

  const thumbnails = withThumbnailBackend(() =>
    FILTER_NAMES.map((name) => {
      const image = new FabricImage(small, { filters: createFilters(name, small) })
      image.applyFilters()
      const thumbnail = image.toDataURL()
      image.dispose()
      return [name, thumbnail] as const
    }),
  )
  return Object.fromEntries(thumbnails) as Record<FilterName, string>
}
