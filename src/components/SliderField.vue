<script setup lang="ts">
import { Slider } from '@/components/ui/slider'

defineProps<{ label: string; min: number; max: number }>()
const model = defineModel<number>({ required: true })

function update(value: number[] | undefined) {
  if (value?.[0] !== undefined) model.value = value[0]
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex justify-between">
      <span>{{ label }}</span>
      <span class="text-muted-foreground tabular-nums">{{ Math.round(model) }}</span>
    </div>
    <Slider
      :model-value="[model]"
      :min="min"
      :max="max"
      :thumb-label="label"
      @update:model-value="update"
    />
  </div>
</template>
