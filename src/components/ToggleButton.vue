<script setup lang="ts">
defineProps<{ label: string; pressed: boolean }>()
</script>

<template>
  <button
    type="button"
    class="flex size-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 aria-pressed:bg-neutral-900 aria-pressed:text-white"
    :aria-label="label"
    :aria-pressed="pressed"
    :title="label"
  >
    <slot />
  </button>
</template>
