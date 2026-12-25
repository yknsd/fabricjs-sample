<script setup lang="ts">
import { ref } from 'vue'

import { EXPORT_FORMATS, type ExportFormat } from '@/editor/types'

defineEmits<{ export: [format: ExportFormat] }>()

const format = ref<ExportFormat>('jpeg')
</script>

<template>
  <form class="space-y-4 text-sm" @submit.prevent="$emit('export', format)">
    <fieldset class="space-y-2">
      <legend class="mb-2 font-medium">Format</legend>
      <label v-for="value in EXPORT_FORMATS" :key="value" class="flex items-center gap-2">
        <input v-model="format" type="radio" name="format" :value="value" />
        {{ value.toUpperCase() }}
      </label>
    </fieldset>
    <button
      type="submit"
      class="w-full rounded-lg bg-neutral-900 px-3 py-2 font-medium text-white hover:bg-neutral-700"
    >
      Export
    </button>
  </form>
</template>
