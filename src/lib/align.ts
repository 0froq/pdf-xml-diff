import { diffArrays } from 'diff'
import { tokenize, type Token } from './tokenize.ts'

export interface AlignBlock {
  kind: 'equal' | 'mismatch'
  xmlText: string
  pdfText: string
  xmlTokens: number
  pdfTokens: number
  matchedTokens: number
}

export interface AlignStats {
  xmlTokens: number
  pdfTokens: number
  matchedTokens: number
  xmlMatchedRatio: number
  pdfMatchedRatio: number
  mismatchBlocks: number
  totalBlocks: number
}

export interface AlignResult {
  blocks: AlignBlock[]
  stats: AlignStats
}

export interface AlignOptions {
  /** Equal runs shorter than this are folded into the surrounding mismatch. */
  minEqualTokens?: number
}

interface RawBlock {
  kind: 'equal' | 'mismatch'
  xmlStart: number
  xmlEnd: number
  pdfStart: number
  pdfEnd: number
}

function sliceText(text: string, tokens: Token[], start: number, end: number): string {
  if (start >= end) return ''
  const from = start === 0 ? 0 : (tokens[start - 1]?.end ?? 0)
  const to = end >= tokens.length ? text.length : (tokens[end - 1]?.end ?? text.length)
  return text.slice(from, to).trim()
}

export function alignTexts(
  xmlText: string,
  pdfText: string,
  options: AlignOptions = {},
): AlignResult {
  const minEqualTokens = Math.max(1, Math.floor(options.minEqualTokens ?? 3))
  const xmlTokens = tokenize(xmlText)
  const pdfTokens = tokenize(pdfText)

  const parts = diffArrays(
    xmlTokens.map(token => token.normalized),
    pdfTokens.map(token => token.normalized),
  )

  const rawBlocks: RawBlock[] = []
  let xmlIndex = 0
  let pdfIndex = 0
  for (const part of parts) {
    const length = part.value.length
    if (length === 0) continue
    if (!part.added && !part.removed) {
      rawBlocks.push({
        kind: 'equal',
        xmlStart: xmlIndex,
        xmlEnd: xmlIndex + length,
        pdfStart: pdfIndex,
        pdfEnd: pdfIndex + length,
      })
      xmlIndex += length
      pdfIndex += length
    } else if (part.removed) {
      rawBlocks.push({
        kind: 'mismatch',
        xmlStart: xmlIndex,
        xmlEnd: xmlIndex + length,
        pdfStart: pdfIndex,
        pdfEnd: pdfIndex,
      })
      xmlIndex += length
    } else {
      rawBlocks.push({
        kind: 'mismatch',
        xmlStart: xmlIndex,
        xmlEnd: xmlIndex,
        pdfStart: pdfIndex,
        pdfEnd: pdfIndex + length,
      })
      pdfIndex += length
    }
  }

  const cleaned: RawBlock[] = []
  for (const block of rawBlocks) {
    const kind =
      block.kind === 'equal' && block.xmlEnd - block.xmlStart < minEqualTokens
        ? 'mismatch'
        : block.kind
    const previous = cleaned[cleaned.length - 1]
    if (previous && previous.kind === kind) {
      previous.xmlEnd = block.xmlEnd
      previous.pdfEnd = block.pdfEnd
      continue
    }
    cleaned.push({ ...block, kind })
  }

  const blocks: AlignBlock[] = cleaned.map(block => {
    const xmlCount = block.xmlEnd - block.xmlStart
    const pdfCount = block.pdfEnd - block.pdfStart
    return {
      kind: block.kind,
      xmlText: sliceText(xmlText, xmlTokens, block.xmlStart, block.xmlEnd),
      pdfText: sliceText(pdfText, pdfTokens, block.pdfStart, block.pdfEnd),
      xmlTokens: xmlCount,
      pdfTokens: pdfCount,
      matchedTokens: block.kind === 'equal' ? xmlCount : 0,
    }
  })

  const matchedTokens = blocks.reduce((sum, block) => sum + block.matchedTokens, 0)
  const mismatchBlocks = blocks.filter(block => block.kind === 'mismatch').length
  const stats: AlignStats = {
    xmlTokens: xmlTokens.length,
    pdfTokens: pdfTokens.length,
    matchedTokens,
    xmlMatchedRatio: xmlTokens.length > 0 ? matchedTokens / xmlTokens.length : 0,
    pdfMatchedRatio: pdfTokens.length > 0 ? matchedTokens / pdfTokens.length : 0,
    mismatchBlocks,
    totalBlocks: blocks.length,
  }

  return { blocks, stats }
}
