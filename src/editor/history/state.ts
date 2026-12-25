import { FILTER_NAMES, type FilterName } from '../types'

export interface EditorState {
  filter: FilterName
  objects: Record<string, unknown>[]
}

export function parseState(serialized: string): EditorState {
  const state = JSON.parse(serialized) as Partial<EditorState>
  if (!Array.isArray(state.objects) || !FILTER_NAMES.some((name) => name === state.filter)) {
    throw new Error('Invalid editor state')
  }
  return state as EditorState
}
