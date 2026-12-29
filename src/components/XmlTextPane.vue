<script setup lang="ts">
import { computed } from 'vue'
import type { AlignBlock } from '../lib/align.ts'

const props = defineProps<{
  blocks: AlignBlock[]
  showMismatchRed: boolean
  onlyDifferences: boolean
}>()

const visibleBlocks = computed(() =>
  props.blocks.filter(block => !props.onlyDifferences || block.kind === 'mismatch'),
)
</script>

<template>
  <div class="xml-pane">
    <template
      v-for="(block, index) in visibleBlocks"
      :key="index"
    >
      <span
        v-if="block.xmlText"
        class="xml-segment"
        :class="{
          'is-equal': block.kind === 'equal',
          'is-mismatch': block.kind === 'mismatch',
          'is-red': block.kind === 'mismatch' && showMismatchRed,
        }"
        >{{ block.xmlText }}</span
      >
      <span
        v-else
        class="xml-pdf-only"
        >［PDF 独有片段］</span
      >
    </template>
  </div>
</template>

<style scoped>
.xml-pane {
  color: var(--ui-fg);
  font-size: 15px;
  line-height: 1.75;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.xml-segment {
  margin-right: 0.18em;
}

.xml-segment.is-equal {
  background: color-mix(in srgb, var(--ui-success) 9%, transparent);
  color: var(--ui-success);
}

.xml-segment.is-mismatch {
  color: var(--ui-fg);
}

.xml-segment.is-mismatch.is-red {
  background: color-mix(in srgb, var(--ui-danger) 10%, transparent);
  color: var(--ui-danger);
}

.xml-pdf-only {
  display: inline-block;
  margin-right: 0.25em;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.04em;
}
</style>
