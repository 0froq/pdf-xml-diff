<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { Alert, Badge, Checkbox, EmptyState, FileUpload, Slider, Spinner } from '@froq/ui'
import PdfViewer from './components/PdfViewer.vue'
import XmlPage from './components/XmlPage.vue'
import { alignTexts, type AlignResult } from './lib/align.ts'
import { buildPdfHighlights } from './lib/pdf-highlights.ts'
import { destroyPdf, loadPdf, type LoadedPdf } from './lib/pdf.ts'
import { extractXmlTextFromTree } from './lib/xml.ts'
import { parseXml, type XmlElement } from './lib/xml-tree.ts'

const pdfFile = ref<File | null>(null)
const xmlFile = ref<File | null>(null)
const loading = ref(false)
const error = ref('')
const result = ref<AlignResult | null>(null)
const xmlText = ref('')
const pdfText = ref('')
const pdfLoaded = shallowRef<LoadedPdf | null>(null)
const pdfDocument = shallowRef<PDFDocumentProxy | null>(null)
const pdfRevision = ref(0)
const xmlRoot = shallowRef<XmlElement | null>(null)
const showMismatchRed = ref(true)
const onlyDifferences = ref(false)
const minEqualTokens = ref(3)

let runId = 0

const numberFormat = new Intl.NumberFormat('zh-CN')

const pdfHighlights = computed(() => {
  const loaded = pdfLoaded.value
  const aligned = result.value
  if (!loaded || !aligned) return []
  return buildPdfHighlights(loaded.text, loaded.runs, aligned.pdfTokenKinds)
})

function formatNumber(value: number): string {
  return numberFormat.format(value)
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}

async function clearPdf(): Promise<void> {
  const loaded = pdfLoaded.value
  pdfLoaded.value = null
  pdfDocument.value = null
  await nextTick()
  if (loaded) await destroyPdf(loaded).catch(() => undefined)
}

function onPdfChange(files: File[]): void {
  pdfFile.value = files[0] ?? null
  void run()
}

function onXmlChange(files: File[]): void {
  xmlFile.value = files[0] ?? null
  void run()
}

function recompute(): void {
  if (!result.value) return
  result.value = alignTexts(xmlText.value, pdfText.value, {
    minEqualTokens: minEqualTokens.value,
  })
}

async function run(): Promise<void> {
  const id = ++runId
  const pdf = pdfFile.value
  const xml = xmlFile.value

  if (!pdf || !xml) {
    await clearPdf()
    xmlRoot.value = null
    result.value = null
    loading.value = false
    error.value = ''
    return
  }

  loading.value = true
  error.value = ''
  await nextTick()

  try {
    const [pdfBuffer, xmlSource] = await Promise.all([pdf.arrayBuffer(), xml.text()])
    if (id !== runId) return

    const root = parseXml(xmlSource)
    const extractedXml = extractXmlTextFromTree(root)
    const loaded = await loadPdf(pdfBuffer)
    if (id !== runId) {
      await destroyPdf(loaded)
      return
    }

    const aligned = alignTexts(extractedXml, loaded.text, {
      minEqualTokens: minEqualTokens.value,
    })
    if (aligned.stats.xmlTokens === 0 && aligned.stats.pdfTokens === 0) {
      await destroyPdf(loaded)
      throw new Error('两个文件里都没有可比较的文本')
    }

    const previous = pdfLoaded.value
    xmlText.value = extractedXml
    pdfText.value = loaded.text
    result.value = aligned
    xmlRoot.value = root
    pdfLoaded.value = loaded
    pdfDocument.value = loaded.document
    pdfRevision.value += 1

    await nextTick()
    if (previous && previous !== loaded) {
      await destroyPdf(previous).catch(() => undefined)
    }
  } catch (cause) {
    if (id !== runId) return
    result.value = null
    xmlRoot.value = null
    error.value = cause instanceof Error ? cause.message : String(cause)
    await clearPdf()
  } finally {
    if (id === runId) loading.value = false
  }
}

watch(minEqualTokens, () => {
  recompute()
})

onBeforeUnmount(() => {
  runId += 1
  const loaded = pdfLoaded.value
  pdfLoaded.value = null
  pdfDocument.value = null
  if (loaded) void destroyPdf(loaded).catch(() => undefined)
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="topbar-copy">
        <p class="eyebrow">pdf-xml-diff</p>
        <h1>PDF 与 XML 文本对照</h1>
        <p class="lede">
          公式和无法匹配的片段会被跳过，后续一致文本继续对齐。左侧渲染 PDF 页面，右侧渲染 XML
          页面，绿色表示一致，红色表示不一致。
        </p>
      </div>
      <Badge tone="accent">本地解析</Badge>
    </header>

    <main class="main">
      <section class="setup">
        <div class="uploads">
          <FileUpload
            label="PDF 文件"
            choose-text="选择 PDF 或拖到这里"
            hint=".pdf"
            clear-label="移除 PDF"
            accept=".pdf,application/pdf"
            @change="onPdfChange"
          />
          <FileUpload
            label="XML 文件"
            choose-text="选择 XML 或拖到这里"
            hint="JATS XML"
            clear-label="移除 XML"
            accept=".xml,application/xml,text/xml"
            @change="onXmlChange"
          />
        </div>

        <div
          v-if="loading"
          class="status"
        >
          <Spinner label="正在解析" />
          <span>正在解析并对齐...</span>
        </div>
        <Alert
          v-if="error"
          class="setup-alert"
          title="解析失败"
          announcement="assertive"
        >
          {{ error }}
        </Alert>
      </section>

      <template v-if="result">
        <section class="summary">
          <div class="stats">
            <div class="stat">
              <span class="stat-value">{{ formatPercent(result.stats.xmlMatchedRatio) }}</span>
              <span class="stat-label">XML 匹配</span>
            </div>
            <div class="stat">
              <span class="stat-value">{{ formatPercent(result.stats.pdfMatchedRatio) }}</span>
              <span class="stat-label">PDF 匹配</span>
            </div>
            <div class="stat">
              <span class="stat-value">{{ formatNumber(result.stats.matchedTokens) }}</span>
              <span class="stat-label">匹配词数</span>
            </div>
            <div class="stat">
              <span class="stat-value">{{ formatNumber(result.stats.mismatchBlocks) }}</span>
              <span class="stat-label">差异片段</span>
            </div>
          </div>

          <div class="controls">
            <Checkbox
              v-model="showMismatchRed"
              label="不一致标红"
            />
            <Checkbox
              v-model="onlyDifferences"
              label="只看差异"
            />
            <div class="slider-control">
              <Slider
                v-model="minEqualTokens"
                label="最小连续匹配词数"
                :min="1"
                :max="8"
                :step="1"
              />
              <p class="control-hint">连续匹配少于该词数的片段按不一致处理。</p>
            </div>
          </div>
        </section>

        <section class="workspace">
          <div class="pane">
            <header class="pane-head">
              <span class="pane-title">PDF</span>
              <span class="pane-meta">
                {{ pdfFile?.name }} · {{ pdfLoaded?.pageCount ?? 0 }} 页
              </span>
            </header>
            <div class="pane-body pdf-body">
              <PdfViewer
                v-if="pdfDocument"
                :key="pdfRevision"
                :document="pdfDocument"
                :highlights="pdfHighlights"
                :show-mismatch-red="showMismatchRed"
                :only-differences="onlyDifferences"
              />
            </div>
          </div>

          <div class="pane">
            <header class="pane-head">
              <span class="pane-title">XML</span>
              <span class="pane-meta">{{ xmlFile?.name }}</span>
            </header>
            <div class="pane-body xml-body">
              <XmlPage
                v-if="xmlRoot"
                :root="xmlRoot"
                :token-kinds="result.xmlTokenKinds"
                :show-mismatch-red="showMismatchRed"
                :only-differences="onlyDifferences"
              />
            </div>
          </div>
        </section>
      </template>

      <EmptyState
        v-else-if="!loading"
        title="选择 PDF 和 XML 开始对照"
        description="解析后会按词对齐。MathML 公式不会进入 XML 文本，PDF 里的公式文字会留在差异片段中被跳过。"
      />
    </main>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
  background: var(--ui-bg);
  color: var(--ui-fg);
}

.topbar {
  display: flex;
  gap: 24px;
  align-items: end;
  justify-content: space-between;
  padding: 32px 32px 22px;
  border-bottom: 1px solid var(--ui-line);
}

.topbar-copy {
  max-width: 720px;
}

.eyebrow {
  margin: 0 0 10px;
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-family: var(--ui-font-display);
  font-size: clamp(30px, 4vw, 44px);
  font-weight: normal;
  line-height: 1.1;
}

.lede {
  margin: 10px 0 0;
  color: var(--ui-muted);
  font-size: 15px;
  line-height: 1.6;
}

.main {
  max-width: 1600px;
  margin: 0 auto;
  padding: 22px 32px 48px;
}

.setup {
  display: grid;
  gap: 14px;
}

.uploads {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.status {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--ui-muted);
  font-size: 14px;
}

.summary {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 40px;
  align-items: end;
  justify-content: space-between;
  margin-top: 20px;
  padding: 16px 0;
  border-top: 1px solid var(--ui-line);
  border-bottom: 1px solid var(--ui-line);
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}

.stat {
  display: grid;
  gap: 3px;
}

.stat-value {
  font-family: var(--ui-font-meta);
  font-size: 22px;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.stat-label {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  align-items: center;
}

.slider-control {
  display: grid;
  gap: 4px;
  width: 220px;
}

.control-hint {
  margin: 0;
  color: var(--ui-muted);
  font-size: 12px;
  line-height: 1.4;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  height: clamp(560px, 70vh, 1100px);
  margin-top: 20px;
}

.pane {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-bg);
}

.pane-head {
  display: flex;
  flex: none;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--ui-line);
  background: var(--ui-bg);
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.pane-title {
  color: var(--ui-fg);
}

.pane-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pane-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.pdf-body {
  padding: 16px;
  background: color-mix(in srgb, var(--ui-fg) 4%, var(--ui-bg));
}

.xml-body {
  padding: 16px;
  background: color-mix(in srgb, var(--ui-fg) 4%, var(--ui-bg));
}

@media (max-width: 820px) {
  .topbar {
    align-items: start;
    padding: 24px 20px 18px;
  }

  .main {
    padding: 18px 20px 40px;
  }

  .uploads {
    grid-template-columns: 1fr;
  }

  .workspace {
    grid-template-columns: 1fr;
    height: auto;
  }

  .pane {
    max-height: 72vh;
  }
}
</style>
