import { useEventListener } from '@vueuse/core'

const IGNORED_TARGETS = 'input, textarea, select, [contenteditable], [role=listbox], [role=menu]'

export type Shortcuts = Partial<Record<string, () => void>>

/** mod は macOS の Command と、ほかの OS の Ctrl を表す */
export function toShortcutKey(event: KeyboardEvent): string {
  const key = event.key.toLowerCase()
  if (!event.metaKey && !event.ctrlKey) return key
  return `mod+${event.shiftKey ? 'shift+' : ''}${key}`
}

export function useShortcuts(shortcuts: Shortcuts) {
  useEventListener('keydown', (event) => {
    if (event.isComposing || event.altKey) return
    if (event.target instanceof Element && event.target.closest(IGNORED_TARGETS)) return
    const run = shortcuts[toShortcutKey(event)]
    if (!run) return
    event.preventDefault()
    run()
  })
}
