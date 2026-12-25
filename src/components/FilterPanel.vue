<script setup lang="ts">
import { createFilterThumbnails } from '@/editor/filter/filters'
import { FILTER_NAMES } from '@/editor/types'
import { useEditorStore } from '@/stores/editor'

const props = defineProps<{ source: HTMLCanvasElement }>()

const store = useEditorStore()
const thumbnails = createFilterThumbnails(props.source)
</script>

<template>
  <div
    class="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2"
    role="radiogroup"
    aria-label="Filter"
  >
    <label
      v-for="name in FILTER_NAMES"
      :key="name"
      class="group relative text-muted-foreground has-checked:text-foreground cursor-pointer text-center text-xs capitalize"
    >
      <input v-model="store.filter" type="radio" name="filter" class="sr-only" :value="name" />
      <img
        :src="thumbnails[name]"
        alt=""
        class="ring-offset-card group-has-checked:ring-foreground group-has-focus-visible:ring-ring mb-1.5 aspect-square w-full rounded-lg object-cover ring-offset-2 group-has-checked:ring-2 group-has-focus-visible:ring-2"
      />
      {{ name }}
    </label>
  </div>
</template>
