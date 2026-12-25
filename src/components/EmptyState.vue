<script setup lang="ts">
import { ImageUp } from '@lucide/vue'

import { Button } from '@/components/ui/button'

defineEmits<{ open: []; sample: [] }>()

const termsUrl = `${import.meta.env.BASE_URL}terms.html`
</script>

<template>
  <div class="flex h-full items-center justify-center p-6">
    <div class="max-w-sm text-center">
      <ImageUp class="text-muted-foreground mx-auto mb-5 size-8" aria-hidden="true" />
      <h1 class="text-xl font-medium">Drop an image to start editing</h1>
      <p class="text-muted-foreground mt-2 text-sm">
        Or paste one from the clipboard. PNG or JPEG, up to 10 MB. Your image stays in this browser.
      </p>
      <div class="mt-6 flex justify-center gap-2">
        <Button size="lg" class="px-4" @click="$emit('open')">Choose image</Button>
        <Button size="lg" class="px-4" variant="outline" @click="$emit('sample')">
          Try a sample
        </Button>
      </div>
      <p class="text-muted-foreground mt-6 text-xs">
        By using this editor, you agree to the
        <a :href="termsUrl" class="text-foreground underline underline-offset-4">Terms of Use</a>.
        Illegal or harmful use is prohibited.
      </p>
    </div>
  </div>
</template>
