<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Alert, Badge, Checkbox, EmptyState, FileUpload, Slider, Spinner } from '@froq/ui'
import DiffBlocks from './components/DiffBlocks.vue'
import { alignTexts, type AlignResult } from './lib/align.ts'
import { extractPdfText } from './lib/pdf.ts'
import { extractXmlText } from './lib/xml.ts'

const pdfFile = ref<File | null>(null)
const xmlFile = ref<File | null>(null)
const loading = ref(false)
const error = ref('')
const result = ref<AlignResult | null>(null)
const xmlText = ref('')
const pdfText = ref('')
const showMismatchRed = ref(true)
const onlyDifferences = ref(false)
const minEqualTokens = ref(3)

let runId = 0

const numberFormat = new Intl.NumberFormat('zh-CN')

function formatNumber(value: number): string {
  return numberFormat.format(value)
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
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

    const extractedXml = extractXmlText(xmlSource)
    const extractedPdf = await extractPdfText(pdfBuffer)
    if (id !== runId) return

    const aligned = alignTexts(extractedXml, extractedPdf, {
      minEqualTokens: minEqualTokens.value,
    })
    if (aligned.stats.xmlTokens === 0 && aligned.stats.pdfTokens === 0) {
      throw new Error('两个文件里都没有可比较的文本')
    }

    xmlText.value = extractedXml
    pdfText.value = extractedPdf
    result.value = aligned
  } catch (cause) {
    if (id !== runId) return
    result.value = null
    error.value = cause instanceof Error ? cause.message : String(cause)
  } finally {
    if (id === runId) loading.value = false
  }
}

watch(minEqualTokens, () => {
  recompute()
})
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="topbar-copy">
        <p class="eyebrow">pdf-xml-diff</p>
        <h1>PDF 与 XML 文本对照</h1>
        <p class="lede">
          公式和无法匹配的片段会被跳过，后续一致文本继续对齐。绿色表示一致，红色表示不一致。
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

        <section class="diff-shell">
          <div class="diff-head">
            <span>XML 文本</span>
            <span>PDF 文本</span>
          </div>
          <DiffBlocks
            :blocks="result.blocks"
            :show-mismatch-red="showMismatchRed"
            :only-differences="onlyDifferences"
          />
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
  padding: 40px 32px 28px;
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
  font-size: clamp(32px, 4vw, 48px);
  font-weight: normal;
  line-height: 1.1;
}

.lede {
  margin: 12px 0 0;
  color: var(--ui-muted);
  font-size: 15px;
  line-height: 1.6;
}

.main {
  max-width: 1440px;
  margin: 0 auto;
  padding: 28px 32px 64px;
}

.setup {
  display: grid;
  gap: 18px;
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
  gap: 24px 40px;
  align-items: end;
  justify-content: space-between;
  margin-top: 28px;
  padding: 20px 0;
  border-top: 1px solid var(--ui-line);
  border-bottom: 1px solid var(--ui-line);
}

.stats {
  display: flex;
  flex-wrap: wrap;
  gap: 28px;
}

.stat {
  display: grid;
  gap: 4px;
}

.stat-value {
  font-family: var(--ui-font-meta);
  font-size: 24px;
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
  gap: 18px 28px;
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

.diff-shell {
  margin-top: 24px;
}

.diff-head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  padding: 10px 16px;
  border-bottom: 1px solid var(--ui-line-strong);
  background: var(--ui-bg);
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

@media (max-width: 820px) {
  .topbar {
    align-items: start;
    padding: 28px 20px 22px;
  }

  .main {
    padding: 22px 20px 48px;
  }

  .uploads {
    grid-template-columns: 1fr;
  }

  .diff-head {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
