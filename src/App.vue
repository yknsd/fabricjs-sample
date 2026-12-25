<script setup lang="ts">
import { X } from '@lucide/vue'
import { useDark } from '@vueuse/core'
import { defineAsyncComponent, onMounted, ref, shallowRef, useTemplateRef } from 'vue'

import EmptyState from '@/components/EmptyState.vue'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useImageDrop } from '@/composables/useImageDrop'
import { createBlankImage } from '@/editor/image/blank-image'
import { ACCEPTED_IMAGE_TYPES, ImageFileError, loadImageFile } from '@/editor/image/image-file'
import { createSampleImage } from '@/editor/image/sample-image'
import { parseState } from '@/editor/history/state'
import { loadDraft, saveDraftFile, saveDraftState } from '@/services/draft-storage'
import { useEditorStore } from '@/stores/editor'

interface LoadedImage {
  id: number
  filename: string
  source: HTMLCanvasElement
  initialState: string | null
}

// Fabric.js を含むため、画像を開くまで読み込まない
const EditorWorkspace = defineAsyncComponent(() => import('@/components/EditorWorkspace.vue'))

const store = useEditorStore()
useDark()
const fileInput = useTemplateRef('fileInput')
const image = shallowRef<LoadedImage | null>(null)
const errorMessage = ref('')
const isReady = ref(false)
let latestId = 0

async function open(file: File, initialState: string | null = null) {
  const id = ++latestId
  errorMessage.value = ''
  try {
    const source = await loadImageFile(file)
    if (id !== latestId) return
    store.resetForNewImage()
    image.value = { id, filename: file.name, source, initialState }
  } catch (error) {
    if (id !== latestId) return
    if (!(error instanceof ImageFileError)) throw error
    errorMessage.value = error.message
    return
  }
  if (!initialState) await autosave(() => saveDraftFile(file))
}

/** 保存できない環境（容量の不足など）でも、編集は続けられるようにする */
async function autosave(save: () => Promise<void>) {
  try {
    await save()
  } catch (error) {
    console.warn('Autosave failed', error)
  }
}

async function restoreDraft() {
  try {
    const draft = await loadDraft()
    if (!draft || latestId > 0) return
    if (draft.state) parseState(draft.state)
    await open(draft.file, draft.state)
  } catch (error) {
    console.warn('The draft could not be restored', error)
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // 同じファイルを選び直しても change が発火するようにする
  input.value = ''
  if (file) void open(file)
}

async function openBlank() {
  await open(await createBlankImage())
  store.tool = 'draw'
}

async function startNew() {
  // 自動保存は 1 枚分だけなので、新しく始めると今の絵は残らない
  if (store.canUndo && !window.confirm('Start a new drawing? The current one will be deleted.')) {
    return
  }
  await openBlank()
}

async function openSample() {
  await open(await createSampleImage())
}

const isDragging = useImageDrop((file) => void open(file))

onMounted(async () => {
  await restoreDraft()
  isReady.value = true
})
</script>

<template>
  <TooltipProvider :delay-duration="400">
    <main class="bg-muted dark:bg-background relative h-dvh overflow-hidden select-none">
      <EditorWorkspace
        v-if="image"
        :key="image.id"
        :source="image.source"
        :filename="image.filename"
        :initial-state="image.initialState"
        @new="startNew"
        @open="fileInput?.click()"
        @save="(state) => autosave(() => saveDraftState(state))"
      />
      <EmptyState
        v-else-if="isReady"
        @draw="openBlank"
        @open="fileInput?.click()"
        @sample="openSample"
      />

      <input
        ref="fileInput"
        type="file"
        class="hidden"
        aria-label="Image file"
        :accept="ACCEPTED_IMAGE_TYPES.join(',')"
        @change="onFileChange"
      />

      <div
        v-if="errorMessage"
        role="alert"
        class="bg-card absolute top-18 left-1/2 flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-xl border py-1.5 pr-1.5 pl-4 text-sm shadow-sm"
      >
        {{ errorMessage }}
        <Button variant="ghost" size="icon-sm" aria-label="Dismiss" @click="errorMessage = ''">
          <X aria-hidden="true" />
        </Button>
      </div>

      <div
        v-if="isDragging"
        class="bg-background/80 border-foreground/40 pointer-events-none absolute inset-3 flex items-center justify-center rounded-2xl border-2 border-dashed text-lg font-medium"
      >
        Drop to open
      </div>
    </main>
  </TooltipProvider>
</template>
