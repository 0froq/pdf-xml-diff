<script setup lang="ts">
import { computed } from 'vue'
import type { AlignKind } from '../lib/align.ts'
import { renderXmlPage } from '../lib/xml-render.ts'
import type { XmlElement } from '../lib/xml-tree.ts'

const props = defineProps<{
  root: XmlElement
  tokenKinds: readonly AlignKind[]
  showMismatchRed: boolean
  onlyDifferences: boolean
}>()

const html = computed(() => renderXmlPage(props.root, props.tokenKinds).html)
</script>

<template>
  <div
    class="xml-page"
    :class="{ 'is-red': showMismatchRed, 'is-dimmed': onlyDifferences }"
  >
    <div
      class="xml-page-inner"
      v-html="html"
    />
  </div>
</template>

<style scoped>
.xml-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 40px 48px 56px;
  background: var(--ui-bg);
  color: var(--ui-fg);
  box-shadow: 0 1px 6px color-mix(in srgb, var(--ui-fg) 18%, transparent);
  font-family: var(--ui-font-text);
  font-size: 15px;
  line-height: 1.72;
}

.xml-page-inner {
  min-width: 0;
}

.xml-page :deep(.jx-article) {
  display: block;
}

.xml-page :deep(.jx-front) {
  margin-bottom: 26px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--ui-line);
}

.xml-page :deep(.jx-article-title) {
  margin: 0 0 14px;
  font-family: var(--ui-font-display);
  font-size: clamp(28px, 3.2vw, 38px);
  font-weight: normal;
  line-height: 1.14;
}

.xml-page :deep(.jx-journal-meta),
.xml-page :deep(.jx-article-meta) {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  line-height: 1.6;
}

.xml-page :deep(.jx-journal-meta) {
  margin-bottom: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.xml-page :deep(.jx-contrib-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  margin: 12px 0;
  font-size: 14px;
}

.xml-page :deep(.jx-contrib) {
  display: inline-flex;
  gap: 0.25em;
}

.xml-page :deep(.jx-aff) {
  margin: 4px 0;
  color: var(--ui-muted);
  font-size: 13px;
}

.xml-page :deep(.jx-abstract) {
  margin: 22px 0;
  padding: 16px 18px;
  border-left: 2px solid var(--ui-line-strong);
  background: color-mix(in srgb, var(--ui-fg) 3%, transparent);
}

.xml-page :deep(.jx-title) {
  margin: 30px 0 12px;
  font-family: var(--ui-font-display);
  font-size: 25px;
  font-weight: normal;
  line-height: 1.2;
}

.xml-page :deep(h3.jx-title) {
  font-size: 21px;
}

.xml-page :deep(h4.jx-title),
.xml-page :deep(h5.jx-title),
.xml-page :deep(h6.jx-title) {
  font-size: 18px;
}

.xml-page :deep(.jx-abstract .jx-title) {
  margin: 0 0 8px;
  font-family: var(--ui-font-text);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.xml-page :deep(.jx-keywords) {
  margin: 14px 0;
  color: var(--ui-muted);
  font-size: 13px;
}

.xml-page :deep(.jx-kwd) {
  margin-right: 0.6em;
}

.xml-page :deep(p) {
  margin: 0 0 13px;
}

.xml-page :deep(.jx-list) {
  margin: 0 0 14px;
  padding-left: 1.6em;
}

.xml-page :deep(li) {
  margin-bottom: 6px;
}

.xml-page :deep(.jx-inline-formula) {
  display: inline;
}

.xml-page :deep(math) {
  font-size: 1.06em;
}

.xml-page :deep(math[display='block']) {
  display: block;
  max-width: 100%;
  margin: 10px 0;
  overflow-x: auto;
}

.xml-page :deep(.jx-display-formula) {
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 16px 0;
  overflow-x: auto;
}

.xml-page :deep(.jx-label) {
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
}

.xml-page :deep(.jx-table-wrap),
.xml-page :deep(.jx-fig) {
  margin: 20px 0;
}

.xml-page :deep(.jx-caption) {
  margin-bottom: 8px;
  color: var(--ui-muted);
  font-size: 13px;
  line-height: 1.55;
}

.xml-page :deep(.jx-caption p) {
  margin: 0;
}

.xml-page :deep(.jx-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  line-height: 1.5;
}

.xml-page :deep(.jx-table th),
.xml-page :deep(.jx-table td) {
  padding: 6px 8px;
  border: 1px solid var(--ui-line);
  text-align: left;
  vertical-align: top;
}

.xml-page :deep(.jx-table th) {
  background: color-mix(in srgb, var(--ui-fg) 4%, transparent);
  font-weight: 600;
}

.xml-page :deep(.jx-graphic) {
  margin-bottom: 8px;
  padding: 28px 16px;
  border: 1px dashed var(--ui-line);
  color: var(--ui-muted);
  font-family: var(--ui-font-meta);
  font-size: 11px;
  text-align: center;
}

.xml-page :deep(.jx-ref-list) {
  margin-top: 30px;
  padding-top: 18px;
  border-top: 1px solid var(--ui-line);
}

.xml-page :deep(.jx-ref) {
  margin-bottom: 8px;
  padding-left: 2em;
  font-size: 13px;
  line-height: 1.55;
  text-indent: -2em;
}

.xml-page :deep(.jx-citation) {
  display: inline;
}

.xml-page :deep(.jx-ack),
.xml-page :deep(.jx-app),
.xml-page :deep(.jx-statement),
.xml-page :deep(.jx-notes),
.xml-page :deep(.jx-fn) {
  margin: 18px 0;
  font-size: 14px;
}

.xml-page :deep(blockquote) {
  margin: 16px 0;
  padding-left: 16px;
  border-left: 2px solid var(--ui-line);
  color: var(--ui-muted);
}

.xml-page :deep(strong) {
  font-weight: 600;
}

.xml-page :deep(code),
.xml-page :deep(pre) {
  font-family: var(--ui-font-meta);
  font-size: 0.9em;
}

.xml-page :deep(.jx-xref),
.xml-page :deep(.jx-link) {
  color: var(--ui-info);
}

.xml-page :deep(.jx-smallcaps) {
  font-variant: small-caps;
}

.xml-page :deep(.jx-tok) {
  border-radius: 2px;
  transition:
    color var(--ui-dur) var(--ui-ease),
    background-color var(--ui-dur) var(--ui-ease),
    opacity var(--ui-dur) var(--ui-ease);
}

.xml-page :deep(.jx-tok.jx-equal) {
  background: color-mix(in srgb, var(--ui-success) 10%, transparent);
  color: var(--ui-success);
}

.xml-page :deep(.jx-tok.jx-mismatch) {
  color: var(--ui-fg);
}

.xml-page.is-red :deep(.jx-tok.jx-mismatch) {
  background: color-mix(in srgb, var(--ui-danger) 11%, transparent);
  color: var(--ui-danger);
}

.xml-page.is-dimmed :deep(.jx-tok.jx-equal) {
  background: transparent;
  color: var(--ui-muted);
  opacity: 0.45;
}

@media (max-width: 820px) {
  .xml-page {
    padding: 24px 20px 36px;
  }
}
</style>
