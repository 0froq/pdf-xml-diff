<script setup lang="ts">
import { computed } from 'vue'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { PdfHighlight } from '../lib/pdf-highlights.ts'
import PdfPage from './PdfPage.vue'

const props = defineProps<{
  document: PDFDocumentProxy
  highlights: PdfHighlight[]
  showMismatchRed: boolean
  onlyDifferences: boolean
}>()

const pageCount = computed(() => props.document.numPages)

const highlightsByPage = computed(() => {
  const map = new Map<number, PdfHighlight[]>()
  for (const highlight of props.highlights) {
    const pageNumber = highlight.page + 1
    const list = map.get(pageNumber)
    if (list) list.push(highlight)
    else map.set(pageNumber, [highlight])
  }
  return map
})
</script>

<template>
  <div class="pdf-viewer">
    <PdfPage
      v-for="pageNumber in pageCount"
      :key="pageNumber"
      :document="document"
      :page-number="pageNumber"
      :highlights="highlightsByPage.get(pageNumber) ?? []"
      :show-mismatch-red="showMismatchRed"
      :only-differences="onlyDifferences"
    />
  </div>
</template>

<style scoped>
.pdf-viewer {
  display: flex;
  flex-direction: column;
  align-items: center;
}
</style>
