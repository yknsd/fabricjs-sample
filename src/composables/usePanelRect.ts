import { createSharedComposable, useLocalStorage, useWindowSize } from '@vueuse/core'
import { computed } from 'vue'

import { fitRect, type Rect } from '@/lib/rect'

/** 画面の幅がこれ以上なら右側、狭ければ下側を、パネルの最初の位置にする */
const SIDE_LAYOUT_WIDTH = 1024
/** パネルがこれより画面の端に近ければ、絵をパネルの隣に収める */
const DOCK_DISTANCE = 48

type Layout = 'side' | 'bottom'

/** 設定パネルの位置と大きさ。次に開いたときも同じにする */
export const usePanelRect = createSharedComposable(() => {
  const viewport = useWindowSize()
  // null は最初の位置。画面の大きさが変わったときに、端に付いたまま動く
  const stored = useLocalStorage<Record<Layout, Rect | null>>(
    'fabricjs-sample:panel-rect',
    { side: null, bottom: null },
    { mergeDefaults: true },
  )

  const viewportSize = computed(() => ({
    width: viewport.width.value,
    height: viewport.height.value,
  }))
  const layout = computed<Layout>(() =>
    viewport.width.value >= SIDE_LAYOUT_WIDTH ? 'side' : 'bottom',
  )
  const isDefault = computed(() => stored.value[layout.value] === null)

  const rect = computed<Rect>({
    get: () => {
      const { width, height } = viewportSize.value
      const initial =
        layout.value === 'side'
          ? { x: width - 300, y: 76, width: 288, height: Math.min(540, height - 160) }
          : { x: 12, y: height - 392, width: width - 24, height: 320 }
      return fitRect(stored.value[layout.value] ?? initial, viewportSize.value)
    },
    set: (value) => {
      stored.value = { ...stored.value, [layout.value]: value }
    },
  })

  /** パネルが占めている側。画像の上などに浮いているときは null */
  const dock = computed(() => {
    const { x, y, width, height } = rect.value
    if (layout.value === 'bottom') {
      const isWide = width > viewport.width.value * 0.7
      return isWide && viewport.height.value - y - height < DOCK_DISTANCE + 72 ? 'bottom' : null
    }
    if (viewport.width.value - x - width < DOCK_DISTANCE) return 'right'
    return x < DOCK_DISTANCE ? 'left' : null
  })

  function reset() {
    stored.value = { ...stored.value, [layout.value]: null }
  }

  return { rect, layout, dock, isDefault, viewport: viewportSize, reset }
})
