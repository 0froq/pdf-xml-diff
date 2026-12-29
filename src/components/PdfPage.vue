<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { PageViewport, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { Spinner } from '@froq/ui'
import type { PdfHighlight } from '../lib/pdf-highlights.ts'

const props = defineProps<{
  document: PDFDocumentProxy
  pageNumber: number
  highlights: PdfHighlight[]
  showMismatchRed: boolean
  onlyDifferences: boolean
}>()

const CSS_SCALE = 1.25

const container = ref<HTMLDivElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const viewport = shallowRef<PageViewport | null>(null)
const size = ref({ width: 595 * CSS_SCALE, height: 842 * CSS_SCALE })
const ready = ref(false)

let observer: IntersectionObserver | null = null
let renderTask: RenderTask | null = null
let runId = 0

interface CssHighlight {
  left: number
  top: number
  width: number
  height: number
  kind: PdfHighlight['kind']
  red: boolean
}

const rects = computed<CssHighlight[]>(() => {
  const currentViewport = viewport.value
  if (!currentViewport) return []
  const visible = props.onlyDifferences
    ? props.highlights.filter(highlight => highlight.kind === 'mismatch')
    : props.highlights
  return visible.map(highlight => {
    const topY = highlight.baseline + highlight.height * 0.82
    const bottomY = highlight.baseline - highlight.height * 0.22
    const first = currentViewport.convertToViewportPoint(highlight.x, topY) as [number, number]
    const second = currentViewport.convertToViewportPoint(
      highlight.x + highlight.width,
      bottomY,
    ) as [number, number]
    return {
      left: Math.min(first[0], second[0]),
      top: Math.min(first[1], second[1]),
      width: Math.abs(second[0] - first[0]),
      height: Math.abs(second[1] - first[1]),
      kind: highlight.kind,
      red: highlight.kind === 'mismatch' && props.showMismatchRed,
    }
  })
})

async function renderPage(): Promise<void> {
  const id = ++runId
  const canvasElement = canvas.value
  if (!canvasElement) return

  const page = await props.document.getPage(props.pageNumber)
  if (id !== runId) return

  const baseViewport = page.getViewport({ scale: CSS_SCALE })
  viewport.value = baseViewport
  size.value = { width: baseViewport.width, height: baseViewport.height }

  const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  const renderViewport = page.getViewport({ scale: CSS_SCALE * devicePixelRatio })
  canvasElement.width = Math.floor(renderViewport.width)
  canvasElement.height = Math.floor(renderViewport.height)
  canvasElement.style.width = `${baseViewport.width}px`
  canvasElement.style.height = `${baseViewport.height}px`

  renderTask?.cancel()
  const task = page.render({ canvas: canvasElement, viewport: renderViewport })
  renderTask = task
  try {
    await task.promise
  } catch {
    return
  }
  if (id !== runId) return
  ready.value = true
  page.cleanup()
}

onMounted(() => {
  const element = container.value
  if (!element) return

  if (typeof IntersectionObserver === 'undefined') {
    void renderPage()
    return
  }

  observer = new IntersectionObserver(
    entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer?.disconnect()
      observer = null
      void renderPage()
    },
    { rootMargin: '600px 0px' },
  )
  observer.observe(element)
})

onBeforeUnmount(() => {
  runId += 1
  observer?.disconnect()
  renderTask?.cancel()
})
</script>

<template>
  <div
    ref="container"
    class="pdf-page"
    :style="{ width: `${size.width}px`, height: `${size.height}px` }"
  >
    <canvas
      ref="canvas"
      class="pdf-canvas"
    />
    <div
      v-if="ready"
      class="pdf-highlight-layer"
      aria-hidden="true"
    >
      <span
        v-for="(rect, index) in rects"
        :key="index"
        class="pdf-highlight"
        :class="[`is-${rect.kind}`, { 'is-red': rect.red }]"
        :style="{
          left: `${rect.left}px`,
          top: `${rect.top}px`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
        }"
      />
    </div>
    <div
      v-if="!ready"
      class="pdf-loading"
    >
      <Spinner label="正在渲染页面" />
    </div>
  </div>
</template>

<style scoped>
.pdf-page {
  position: relative;
  flex: none;
  margin: 0 auto 18px;
  overflow: hidden;
  background: var(--ui-bg);
  box-shadow: 0 1px 6px color-mix(in srgb, var(--ui-fg) 18%, transparent);
}

.pdf-canvas {
  display: block;
}

.pdf-highlight-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.pdf-highlight {
  position: absolute;
  border-radius: 2px;
  mix-blend-mode: multiply;
}

.pdf-highlight.is-equal {
  background: color-mix(in srgb, var(--ui-success) 28%, transparent);
}

.pdf-highlight.is-mismatch {
  background: color-mix(in srgb, var(--ui-fg) 14%, transparent);
}

.pdf-highlight.is-mismatch.is-red {
  background: color-mix(in srgb, var(--ui-danger) 28%, transparent);
}

.pdf-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--ui-muted);
}
</style>
