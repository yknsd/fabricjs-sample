<script setup lang="ts">
import SliderField from '@/components/SliderField.vue'
import { useEditorStore } from '@/stores/editor'

const store = useEditorStore()
</script>

<template>
  <SliderField v-model="store.eraserWidth" label="Size" :min="5" :max="120" />
  <p class="text-muted-foreground">Erases drawings and text. The image itself is kept.</p>
</template>
