const DATABASE = 'fabricjs-sample'
const STORE = 'draft'

export interface Draft {
  file: File
  state: string | null
}

function request<T>(target: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    target.onsuccess = () => {
      resolve(target.result)
    }
    target.onerror = () => {
      reject(target.error ?? new Error('IndexedDB request failed'))
    }
  })
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const opening = indexedDB.open(DATABASE, 1)
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(STORE)
  }
  const database = await request(opening)
  try {
    return await run(database.transaction(STORE, mode).objectStore(STORE))
  } finally {
    database.close()
  }
}

export function saveDraftFile(file: File): Promise<void> {
  return withStore('readwrite', async (store) => {
    await Promise.all([request(store.put(file, 'file')), request(store.delete('state'))])
  })
}

export function saveDraftState(state: string): Promise<void> {
  return withStore('readwrite', async (store) => {
    await request(store.put(state, 'state'))
  })
}

export function loadDraft(): Promise<Draft | null> {
  return withStore('readonly', async (store) => {
    const [file, state] = await Promise.all([
      request(store.get('file') as IDBRequest<unknown>),
      request(store.get('state') as IDBRequest<unknown>),
    ])
    if (!(file instanceof File)) return null
    return { file, state: typeof state === 'string' ? state : null }
  })
}
