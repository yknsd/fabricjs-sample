import { filters } from 'fabric'

export const FILTER_NAMES = ['none', 'sepia', 'grayscale', 'invert', 'noise', 'pixelate'] as const
export type FilterName = (typeof FILTER_NAMES)[number]

type AnyFilter = InstanceType<(typeof filters)['BaseFilter']>

const factories: Record<FilterName, () => AnyFilter[]> = {
  none: () => [],
  sepia: () => [new filters.Sepia()],
  grayscale: () => [new filters.Grayscale()],
  invert: () => [new filters.Invert()],
  noise: () => [new filters.Noise({ noise: 700 })],
  pixelate: () => [new filters.Pixelate({ blocksize: 7 })],
}

export function createFilters(name: FilterName): AnyFilter[] {
  return factories[name]()
}
