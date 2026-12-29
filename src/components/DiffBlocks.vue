<script setup lang="ts">
import { computed } from 'vue'
import type { AlignBlock } from '../lib/align.ts'

const props = defineProps<{
  blocks: AlignBlock[]
  showMismatchRed: boolean
  onlyDifferences: boolean
}>()

const visibleBlocks = computed(() =>
  props.onlyDifferences ? props.blocks.filter(block => block.kind === 'mismatch') : props.blocks,
)
</script>

<template>
  <div class="diff-blocks">
    <div
      v-for="(block, index) in visibleBlocks"
      :key="index"
      class="diff-row"
      :class="{
        'is-equal': block.kind === 'equal',
        'is-mismatch': block.kind === 'mismatch',
        'is-red': block.kind === 'mismatch' && showMismatchRed,
      }"
    >
      <div class="diff-cell">
        <p
          v-if="block.xmlText"
          class="diff-text"
        >
          {{ block.xmlText }}
        </p>
        <p
          v-else
          class="diff-empty"
        >
          仅 PDF 有
        </p>
      </div>
      <div class="diff-cell">
        <p
          v-if="block.pdfText"
          class="diff-text"
        >
          {{ block.pdfText }}
        </p>
        <p
          v-else
          class="diff-empty"
        >
          仅 XML 有
        </p>
      </div>
    </div>
    <p
      v-if="visibleBlocks.length === 0"
      class="diff-none"
    >
      没有差异片段。
    </p>
  </div>
</template>

<style scoped>
.diff-blocks {
  border-top: 1px solid var(--ui-line);
}

.diff-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  border-bottom: 1px solid var(--ui-line);
}

.diff-cell {
  min-width: 0;
  padding: 12px 16px;
}

.diff-cell + .diff-cell {
  border-left: 1px solid var(--ui-line);
}

.diff-text {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.7;
}

.diff-empty {
  margin: 0;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.diff-row.is-equal .diff-cell {
  background: color-mix(in srgb, var(--ui-success) 9%, transparent);
}

.diff-row.is-equal .diff-text {
  color: var(--ui-success);
}

.diff-row.is-mismatch .diff-text {
  color: var(--ui-fg);
}

.diff-row.is-mismatch.is-red .diff-cell {
  background: color-mix(in srgb, var(--ui-danger) 10%, transparent);
}

.diff-row.is-mismatch.is-red .diff-text {
  color: var(--ui-danger);
}

.diff-none {
  margin: 0;
  padding: 28px 16px;
  color: var(--ui-muted);
  font-size: 14px;
}

@media (max-width: 720px) {
  .diff-row {
    grid-template-columns: 1fr;
  }

  .diff-cell + .diff-cell {
    border-top: 1px solid var(--ui-line);
    border-left: 0;
  }
}
</style>
