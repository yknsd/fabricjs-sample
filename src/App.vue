<script setup lang="ts">
import { ImageUp } from '@lucide/vue'
import { shallowRef, useTemplateRef } from 'vue'

import EditorWorkspace from '@/components/EditorWorkspace.vue'
import { ACCEPTED_IMAGE_TYPES, baseName, ImageFileError, loadImageFile } from '@/editor/image-file'
import { useEditorStore } from '@/stores/editor'

interface LoadedImage {
  id: number
  name: string
  source: HTMLCanvasElement
}

const store = useEditorStore()
const fileInput = useTemplateRef('fileInput')
const image = shallowRef<LoadedImage | null>(null)
const errorMessage = shallowRef('')
let latestId = 0

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 同じファイルを選び直しても change が発火するようにする
  input.value = ''
  if (!file) return

  const id = ++latestId
  errorMessage.value = ''
  try {
    const source = await loadImageFile(file)
    if (id !== latestId) return
    store.resetForNewImage()
    image.value = { id, name: baseName(file.name), source }
  } catch (error) {
    if (id !== latestId) return
    if (!(error instanceof ImageFileError)) throw error
    errorMessage.value = error.message
  }
}
</script>

<template>
  <div class="min-h-dvh bg-neutral-50 text-neutral-900">
    <header
      class="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3"
    >
      <h1 class="font-semibold">Fabric.js Image Editor</h1>
      <button
        type="button"
        class="flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-700"
        @click="fileInput?.click()"
      >
        <ImageUp :size="16" aria-hidden="true" />
        Select image
      </button>
      <input
        ref="fileInput"
        type="file"
        class="hidden"
        aria-label="Image file"
        :accept="ACCEPTED_IMAGE_TYPES.join(',')"
        @change="onFileChange"
      />
    </header>

    <main class="mx-auto max-w-6xl p-4">
      <p v-if="errorMessage" role="alert" class="mb-4 text-sm text-red-700">{{ errorMessage }}</p>
      <EditorWorkspace v-if="image" :key="image.id" :source="image.source" :name="image.name" />
      <p v-else class="py-24 text-center text-neutral-600">
        Select a PNG or JPEG image to start editing.
      </p>
    </main>
  </div>
</template>
