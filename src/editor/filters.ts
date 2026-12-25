import { FabricImage, filters } from 'fabric'

import { scaleToEdge, type Size } from './geometry'
import { FILTER_NAMES, type FilterName } from './types'

type AnyFilter = InstanceType<(typeof filters)['BaseFilter']>

const factories: Record<FilterName, (size: Size) => AnyFilter[]> = {
  none: () => [],
  sepia: () => [new filters.Sepia()],
  grayscale: () => [new filters.Grayscale()],
  invert: () => [new filters.Invert()],
  noise: () => [new filters.Noise({ noise: 200 })],
  // 画像の大きさによらず、同じ粗さに見えるようにする
  pixelate: ({ width, height }) => [
    new filters.Pixelate({ blocksize: Math.max(2, Math.round(Math.max(width, height) / 50)) }),
  ],
}

export function createFilters(name: FilterName, size: Size): AnyFilter[] {
  return factories[name](size)
}

const THUMBNAIL_EDGE = 160

export function createFilterThumbnails(source: HTMLCanvasElement): Record<FilterName, string> {
  const scale = Math.min(1, scaleToEdge(source, THUMBNAIL_EDGE))
  const small = document.createElement('canvas')
  small.width = Math.max(1, Math.round(source.width * scale))
  small.height = Math.max(1, Math.round(source.height * scale))
  small.getContext('2d')?.drawImage(source, 0, 0, small.width, small.height)

  const thumbnails = FILTER_NAMES.map((name) => {
    const image = new FabricImage(small, { filters: createFilters(name, small) })
    image.applyFilters()
    return [name, image.toDataURL()] as const
  })
  return Object.fromEntries(thumbnails) as Record<FilterName, string>
}
