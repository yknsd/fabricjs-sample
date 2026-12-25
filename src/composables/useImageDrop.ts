import { useEventListener } from '@vueuse/core'
import { ref } from 'vue'

/** ページのどこかに画像をドロップするか、貼り付けたときに受け取る */
export function useImageDrop(onFile: (file: File) => void) {
  const isDragging = ref(false)

  useEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    isDragging.value = true
  })
  useEventListener('dragleave', (event) => {
    // 子要素の間の移動ではなく、ウィンドウの外に出たときだけ解除する
    if (!event.relatedTarget) isDragging.value = false
  })
  useEventListener('drop', (event) => {
    isDragging.value = false
    const file = event.dataTransfer?.files[0]
    if (!file) return
    event.preventDefault()
    onFile(file)
  })
  useEventListener('paste', (event) => {
    const file = event.clipboardData?.files[0]
    if (!file) return
    event.preventDefault()
    onFile(file)
  })

  return isDragging
}
