<script setup lang="ts">
import { FILTER_NAMES } from '@/editor/filters'
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
</script>

<template>
  <fieldset>
    <legend class="mb-2 text-sm font-medium">Filter</legend>
    <div class="grid grid-cols-2 gap-2">
      <label
        v-for="name in FILTER_NAMES"
        :key="name"
        class="cursor-pointer rounded-lg border border-neutral-200 px-3 py-2 text-sm capitalize has-checked:border-neutral-900 has-checked:bg-neutral-100 has-focus-visible:outline-2"
      >
        <input v-model="store.filter" type="radio" name="filter" class="sr-only" :value="name" />
        {{ name }}
      </label>
    </div>
  </fieldset>
</template>
