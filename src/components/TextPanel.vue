<script setup lang="ts">
import {
  Bold,
  Italic,
  Strikethrough,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Underline,
} from '@lucide/vue'

import ColorField from '@/components/ColorField.vue'
import SliderField from '@/components/SliderField.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Toggle } from '@/components/ui/toggle'
import { TEXT_ALIGNS } from '@/editor/types'
import { FONT_FAMILIES, useEditorStore } from '@/stores/editor'

const store = useEditorStore()

const styles = [
  { key: 'bold', label: 'Bold', icon: Bold },
  { key: 'italic', label: 'Italic', icon: Italic },
  { key: 'underline', label: 'Underline', icon: Underline },
  { key: 'strikethrough', label: 'Strikethrough', icon: Strikethrough },
] as const

const aligns = {
  left: { label: 'Align left', icon: TextAlignStart },
  center: { label: 'Align center', icon: TextAlignCenter },
  right: { label: 'Align right', icon: TextAlignEnd },
}
</script>

<template>
  <p v-if="store.tool === 'text' && !store.selectionKind" class="text-muted-foreground">
    Click the image to add text.
  </p>
  <Select
    :model-value="store.textStyle.fontFamily"
    @update:model-value="store.updateTextStyle({ fontFamily: String($event) })"
  >
    <SelectTrigger class="w-full" aria-label="Font"><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem
        v-for="font in FONT_FAMILIES"
        :key="font"
        :value="font"
        :style="{ fontFamily: font }"
      >
        {{ font }}
      </SelectItem>
    </SelectContent>
  </Select>
  <SliderField
    class="shrink-0"
    label="Size"
    :min="12"
    :max="200"
    :model-value="store.textStyle.fontSize"
    @update:model-value="store.updateTextStyle({ fontSize: $event })"
  />
  <ColorField
    :model-value="store.textStyle.color"
    @update:model-value="store.updateTextStyle({ color: $event })"
  />
  <div class="flex shrink-0 justify-between">
    <div class="flex" role="group" aria-label="Text style">
      <Toggle
        v-for="{ key, label, icon } in styles"
        :key="key"
        size="sm"
        class="px-1.5 pointer-coarse:size-9"
        :aria-label="label"
        :title="label"
        :model-value="store.textStyle[key]"
        @update:model-value="store.updateTextStyle({ [key]: $event })"
      >
        <component :is="icon" aria-hidden="true" />
      </Toggle>
    </div>
    <div class="flex" role="group" aria-label="Text alignment">
      <Toggle
        v-for="align in TEXT_ALIGNS"
        :key="align"
        size="sm"
        class="px-1.5 pointer-coarse:size-9"
        :aria-label="aligns[align].label"
        :title="aligns[align].label"
        :model-value="store.textStyle.align === align"
        @update:model-value="store.updateTextStyle({ align })"
      >
        <component :is="aligns[align].icon" aria-hidden="true" />
      </Toggle>
    </div>
  </div>
</template>
