<script setup lang="ts">
import type { FunctionalComponent } from 'vue'

import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

defineOptions({ inheritAttrs: false })

withDefaults(
  defineProps<{
    label: string
    icon: FunctionalComponent
    shortcut?: string
    pressed?: boolean
    side?: 'top' | 'bottom'
  }>(),
  { shortcut: undefined, pressed: undefined, side: 'bottom' },
)
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        variant="ghost"
        size="icon-lg"
        class="aria-pressed:bg-primary pointer-coarse:size-10 sm:pointer-coarse:size-11 aria-pressed:text-primary-foreground"
        :aria-label="label"
        :aria-pressed="pressed"
        v-bind="$attrs"
      >
        <component :is="icon" aria-hidden="true" />
      </Button>
    </TooltipTrigger>
    <TooltipContent :side="side" :side-offset="6">
      {{ label }}
      <kbd v-if="shortcut" class="font-sans opacity-60">{{ shortcut }}</kbd>
    </TooltipContent>
  </Tooltip>
</template>
