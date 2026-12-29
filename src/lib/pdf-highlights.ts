import type { PdfRect, PdfTextRun } from './pdf-layout.ts'
import { tokenize } from './tokenize.ts'

export type PdfHighlightKind = 'equal' | 'mismatch'

export interface PdfHighlight extends PdfRect {
  kind: PdfHighlightKind
}

function tokenRects(text: string, runs: PdfTextRun[]): PdfRect[][] {
  const tokens = tokenize(text)
  const result: PdfRect[][] = []
  let runIndex = 0

  for (const token of tokens) {
    while (runIndex < runs.length && (runs[runIndex]?.end ?? 0) <= token.start) {
      runIndex += 1
    }
    const rects: PdfRect[] = []
    let cursor = runIndex
    while (cursor < runs.length) {
      const run = runs[cursor]
      if (!run || run.start >= token.end) break
      const overlapStart = Math.max(token.start, run.start)
      const overlapEnd = Math.min(token.end, run.end)
      if (overlapEnd > overlapStart) {
        const span = Math.max(1, run.end - run.start)
        const fractionStart = (overlapStart - run.start) / span
        const fractionEnd = (overlapEnd - run.start) / span
        rects.push({
          page: run.rect.page,
          x: run.rect.x + run.rect.width * fractionStart,
          baseline: run.rect.baseline,
          width: Math.max(1, run.rect.width * (fractionEnd - fractionStart)),
          height: run.rect.height,
        })
      }
      cursor += 1
    }
    result.push(rects)
  }

  return result
}

export function buildPdfHighlights(
  text: string,
  runs: PdfTextRun[],
  tokenKinds: readonly PdfHighlightKind[],
): PdfHighlight[] {
  const rects = tokenRects(text, runs)
  const raw: PdfHighlight[] = []
  for (let index = 0; index < rects.length; index += 1) {
    const kind = tokenKinds[index] ?? 'mismatch'
    for (const rect of rects[index] ?? []) raw.push({ ...rect, kind })
  }

  raw.sort(
    (left, right) => left.page - right.page || right.baseline - left.baseline || left.x - right.x,
  )

  const merged: PdfHighlight[] = []
  for (const item of raw) {
    const last = merged[merged.length - 1]
    if (
      last &&
      last.page === item.page &&
      last.kind === item.kind &&
      Math.abs(last.baseline - item.baseline) < 1.5 &&
      Math.abs(last.height - item.height) < 2 &&
      item.x <= last.x + last.width + Math.max(2, item.height * 0.9) &&
      item.x >= last.x - 1
    ) {
      last.width = Math.max(last.x + last.width, item.x + item.width) - last.x
      continue
    }
    merged.push({ ...item })
  }
  return merged
}
