import type { AlignKind } from './align.ts'
import { tokenize } from './tokenize.ts'
import type { XmlElement } from './xml-tree.ts'

const STRUCTURAL_TAGS = new Set([
  'article',
  'front',
  'body',
  'back',
  'journal-meta',
  'article-meta',
  'title-group',
  'contrib-group',
  'aff',
  'author-notes',
  'abstract',
  'kwd-group',
  'sec',
  'list',
  'list-item',
  'ref-list',
  'ref',
  'table-wrap',
  'table',
  'thead',
  'tbody',
  'tr',
  'fig',
  'caption',
  'disp-formula',
  'app-group',
  'app',
  'ack',
  'notes',
  'fn',
  'statement',
  'disp-quote',
])

const SKIP_RENDER_TAGS = new Set(['tex-math', 'role', 'contrib-id'])

interface RenderState {
  index: number
  kinds: readonly AlignKind[]
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, '&quot;')
}

function renderText(text: string, state: RenderState): string {
  const tokens = tokenize(text)
  if (tokens.length === 0) return escapeHtml(text)
  let html = ''
  let cursor = 0
  for (const token of tokens) {
    html += escapeHtml(text.slice(cursor, token.start))
    const kind = state.kinds[state.index] ?? 'mismatch'
    html += `<span class="jx-tok jx-${kind}">${escapeHtml(token.raw)}</span>`
    state.index += 1
    cursor = token.end
  }
  html += escapeHtml(text.slice(cursor))
  return html
}

function renderMath(element: XmlElement): string {
  if (element.local === 'annotation' || element.local === 'annotation-xml') return ''
  const attrs = Object.entries(element.attrs)
    .map(([name, value]) => ` ${escapeAttr(name)}="${escapeAttr(value)}"`)
    .join('')
  const inner = element.children
    .map(child => (child.type === 'text' ? escapeHtml(child.text) : renderMath(child)))
    .join('')
  return `<${element.local}${attrs}>${inner}</${element.local}>`
}

function renderChildren(element: XmlElement, state: RenderState, depth: number): string {
  const structural = STRUCTURAL_TAGS.has(element.local)
  let html = ''
  for (const child of element.children) {
    if (child.type === 'text') {
      if (structural && !child.text.trim()) continue
      html += renderText(child.text, state)
    } else {
      html += renderElement(child, state, depth)
    }
  }
  return html
}

function renderElement(element: XmlElement, state: RenderState, depth: number): string {
  const local = element.local
  if (local === 'math') return renderMath(element)
  if (SKIP_RENDER_TAGS.has(local)) return ''

  if (local === 'sec') {
    const inner = renderChildren(element, state, depth + 1)
    return `<section class="jx-sec">${inner}</section>`
  }

  const inner = renderChildren(element, state, depth)

  switch (local) {
    case 'article':
      return `<article class="jx-article">${inner}</article>`
    case 'front':
      return `<header class="jx-front">${inner}</header>`
    case 'body':
      return `<div class="jx-body">${inner}</div>`
    case 'back':
      return `<footer class="jx-back">${inner}</footer>`
    case 'title': {
      const level = Math.min(6, Math.max(2, depth + 1))
      return `<h${level} class="jx-title">${inner}</h${level}>`
    }
    case 'article-title':
      return `<h1 class="jx-article-title">${inner}</h1>`
    case 'journal-title':
      return `<span class="jx-journal-title">${inner}</span>`
    case 'journal-meta':
      return `<div class="jx-journal-meta">${inner}</div>`
    case 'article-meta':
      return `<div class="jx-article-meta">${inner}</div>`
    case 'title-group':
      return `<div class="jx-title-group">${inner}</div>`
    case 'contrib-group':
      return `<div class="jx-contrib-group">${inner}</div>`
    case 'contrib':
      return `<span class="jx-contrib">${inner}</span>`
    case 'name':
      return `<span class="jx-name">${inner}</span>`
    case 'surname':
      return `<span class="jx-surname">${inner}</span>`
    case 'given-names':
      return `<span class="jx-given-names">${inner}</span>`
    case 'aff':
      return `<div class="jx-aff">${inner}</div>`
    case 'abstract':
      return `<section class="jx-abstract">${inner}</section>`
    case 'kwd-group':
      return `<div class="jx-keywords">${inner}</div>`
    case 'kwd':
      return `<span class="jx-kwd">${inner}</span>`
    case 'p':
      return `<p>${inner}</p>`
    case 'list': {
      const tag = element.attrs['list-type'] === 'bullet' ? 'ul' : 'ol'
      return `<${tag} class="jx-list">${inner}</${tag}>`
    }
    case 'list-item':
      return `<li>${inner}</li>`
    case 'disp-formula':
      return `<div class="jx-display-formula">${inner}</div>`
    case 'inline-formula':
      return `<span class="jx-inline-formula">${inner}</span>`
    case 'label':
      return `<span class="jx-label">${inner}</span>`
    case 'caption':
      return `<figcaption class="jx-caption">${inner}</figcaption>`
    case 'table-wrap':
      return `<figure class="jx-table-wrap">${inner}</figure>`
    case 'table':
      return `<table class="jx-table">${inner}</table>`
    case 'thead':
      return `<thead>${inner}</thead>`
    case 'tbody':
      return `<tbody>${inner}</tbody>`
    case 'tr':
      return `<tr>${inner}</tr>`
    case 'th':
      return `<th>${inner}</th>`
    case 'td':
      return `<td>${inner}</td>`
    case 'fig':
      return `<figure class="jx-fig">${inner}</figure>`
    case 'graphic':
      return '<div class="jx-graphic">[图形]</div>'
    case 'ref-list':
      return `<section class="jx-ref-list">${inner}</section>`
    case 'ref':
      return `<div class="jx-ref">${inner}</div>`
    case 'mixed-citation':
    case 'element-citation':
      return `<span class="jx-citation">${inner}</span>`
    case 'ack':
      return `<section class="jx-ack">${inner}</section>`
    case 'app-group':
    case 'app':
      return `<section class="jx-app">${inner}</section>`
    case 'notes':
      return `<div class="jx-notes">${inner}</div>`
    case 'fn':
      return `<div class="jx-fn">${inner}</div>`
    case 'statement':
      return `<section class="jx-statement">${inner}</section>`
    case 'disp-quote':
      return `<blockquote class="jx-quote">${inner}</blockquote>`
    case 'bold':
    case 'b':
      return `<strong>${inner}</strong>`
    case 'italic':
    case 'i':
      return `<em>${inner}</em>`
    case 'sup':
      return `<sup>${inner}</sup>`
    case 'sub':
      return `<sub>${inner}</sub>`
    case 'underline':
      return `<u>${inner}</u>`
    case 'sc':
      return `<span class="jx-smallcaps">${inner}</span>`
    case 'monospace':
    case 'code':
      return `<code>${inner}</code>`
    case 'preformat':
      return `<pre>${inner}</pre>`
    case 'xref':
      return `<span class="jx-xref">${inner}</span>`
    case 'ext-link':
    case 'uri':
    case 'email':
      return `<span class="jx-link">${inner}</span>`
    case 'named-content':
    case 'styled-content':
      return `<span>${inner}</span>`
    default:
      return `<span class="jx-unknown">${inner}</span>`
  }
}

export interface RenderedXmlPage {
  html: string
  tokenCount: number
}

export function renderXmlPage(root: XmlElement, tokenKinds: readonly AlignKind[]): RenderedXmlPage {
  const state: RenderState = { index: 0, kinds: tokenKinds }
  const html = renderChildren(root, state, 0)
  return { html, tokenCount: state.index }
}
