<script setup lang="ts">
import { Download, FilePlus, ImageUp, Moon, Redo2, Sun, Undo2 } from '@lucide/vue'
import { useDark } from '@vueuse/core'

import FloatingBar from '@/components/FloatingBar.vue'
import IconButton from '@/components/IconButton.vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EXPORT_FORMATS, type ExportFormat } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'

defineProps<{ filename: string }>()
defineEmits<{ new: []; open: []; undo: []; redo: []; export: [format: ExportFormat] }>()

const store = useEditorStore()
const isDark = useDark()
const isMac = navigator.userAgent.includes('Mac')
const descriptions: Record<ExportFormat, string> = {
  jpeg: 'Small file',
  png: 'Lossless',
  svg: 'Vector text and lines',
  json: 'Fabric.js data',
}
</script>

<template>
  <header class="pointer-events-none flex items-start justify-between gap-2">
    <FloatingBar class="min-w-0">
      <IconButton label="New drawing" :icon="FilePlus" @click="$emit('new')" />
      <IconButton label="Open image" shortcut="O" :icon="ImageUp" @click="$emit('open')" />
      <h1 class="truncate pr-3 text-sm max-sm:hidden">{{ filename }}</h1>
    </FloatingBar>

    <div class="flex gap-2">
      <FloatingBar>
        <IconButton
          label="Undo"
          :shortcut="isMac ? '⌘Z' : 'Ctrl+Z'"
          :icon="Undo2"
          :disabled="!store.canUndo"
          @click="$emit('undo')"
        />
        <IconButton
          label="Redo"
          :shortcut="isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z'"
          :icon="Redo2"
          :disabled="!store.canRedo"
          @click="$emit('redo')"
        />
        <IconButton
          :label="isDark ? 'Use light theme' : 'Use dark theme'"
          :icon="isDark ? Sun : Moon"
          @click="isDark = !isDark"
        />
      </FloatingBar>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button class="pointer-events-auto h-11 rounded-xl px-4 shadow-sm pointer-coarse:h-12.5">
            <Download aria-hidden="true" />
            Export
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-56">
          <DropdownMenuItem
            v-for="format in EXPORT_FORMATS"
            :key="format"
            class="justify-between pointer-coarse:py-3"
            @select="$emit('export', format)"
          >
            {{ format.toUpperCase() }}
            <span class="text-muted-foreground text-xs">{{ descriptions[format] }}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </header>
</template>
