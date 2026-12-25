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

import ToggleButton from '@/components/ToggleButton.vue'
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
  <div class="space-y-4 text-sm">
    <p class="text-neutral-600">Click the image to add text.</p>
    <label class="flex items-center justify-between">
      Color
      <input
        type="color"
        :value="store.textStyle.color"
        @input="store.updateTextStyle({ color: ($event.target as HTMLInputElement).value })"
      />
    </label>
    <label class="flex items-center justify-between">
      Font
      <select
        class="rounded-lg border border-neutral-300 px-2 py-1"
        :value="store.textStyle.fontFamily"
        @change="store.updateTextStyle({ fontFamily: ($event.target as HTMLSelectElement).value })"
      >
        <option v-for="font in FONT_FAMILIES" :key="font">{{ font }}</option>
      </select>
    </label>
    <label class="block">
      <span class="flex justify-between">
        Size <output>{{ store.textStyle.fontSize }}px</output>
      </span>
      <input
        type="range"
        class="w-full"
        min="10"
        max="120"
        :value="store.textStyle.fontSize"
        @input="
          store.updateTextStyle({ fontSize: ($event.target as HTMLInputElement).valueAsNumber })
        "
      />
    </label>
    <div class="flex" role="group" aria-label="Text style">
      <ToggleButton
        v-for="{ key, label, icon } in styles"
        :key="key"
        :label="label"
        :pressed="store.textStyle[key]"
        @click="store.updateTextStyle({ [key]: !store.textStyle[key] })"
      >
        <component :is="icon" :size="18" aria-hidden="true" />
      </ToggleButton>
    </div>
    <div class="flex" role="group" aria-label="Text alignment">
      <ToggleButton
        v-for="align in TEXT_ALIGNS"
        :key="align"
        :label="aligns[align].label"
        :pressed="store.textStyle.align === align"
        @click="store.updateTextStyle({ align })"
      >
        <component :is="aligns[align].icon" :size="18" aria-hidden="true" />
      </ToggleButton>
    </div>
  </div>
</template>
