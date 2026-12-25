/** 状態の控えを順に保持する。直前と同じ状態は記録しない */
export class History<T> {
  #past: T[] = []
  #present: T
  #future: T[] = []
  readonly #limit: number

  constructor(initial: T, limit = 100) {
    this.#present = initial
    this.#limit = limit
  }

  get present(): T {
    return this.#present
  }

  get canUndo(): boolean {
    return this.#past.length > 0
  }

  get canRedo(): boolean {
    return this.#future.length > 0
  }

  push(state: T): boolean {
    if (state === this.#present) return false
    this.#past.push(this.#present)
    if (this.#past.length > this.#limit) this.#past.shift()
    this.#present = state
    this.#future = []
    return true
  }

  undo(): boolean {
    const previous = this.#past.pop()
    if (previous === undefined) return false
    this.#future.push(this.#present)
    this.#present = previous
    return true
  }

  redo(): boolean {
    const next = this.#future.pop()
    if (next === undefined) return false
    this.#past.push(this.#present)
    this.#present = next
    return true
  }
}
