import { describe, expect, it } from 'vitest'
import { buildPdfHighlights } from './pdf-highlights.ts'
import { buildPdfTextDocument, type PdfTextItem } from './pdf-layout.ts'

function item(str: string, x: number, y: number, width = str.length * 5): PdfTextItem {
  return {
    str,
    transform: [10, 0, 0, 10, x, y],
    width,
    height: 10,
    hasEOL: false,
  }
}

describe('buildPdfHighlights', () => {
  it('maps token kinds to rects and merges adjacent tokens on one line', () => {
    const pages: PdfTextItem[][] = [[{ ...item('alpha beta gamma', 100, 700, 90), hasEOL: true }]]
    const document = buildPdfTextDocument(pages)
    const highlights = buildPdfHighlights(document.text, document.runs, [
      'equal',
      'equal',
      'mismatch',
    ])
    expect(highlights).toHaveLength(2)
    expect(highlights[0]?.kind).toBe('equal')
    expect(highlights[0]?.page).toBe(0)
    expect(highlights[1]?.kind).toBe('mismatch')
    expect(highlights[1]?.x).toBeGreaterThan(highlights[0]?.x ?? 0)
  })

  it('keeps rects from both lines when a token is joined across a hyphen', () => {
    const pages: PdfTextItem[][] = [
      [
        { ...item('informa-', 100, 700, 45), hasEOL: true },
        { ...item('tion', 100, 686, 20), hasEOL: true },
      ],
    ]
    const document = buildPdfTextDocument(pages)
    expect(document.text).toBe('information')
    const highlights = buildPdfHighlights(document.text, document.runs, ['equal'])
    expect(highlights).toHaveLength(2)
    expect(new Set(highlights.map(highlight => highlight.baseline))).toEqual(new Set([700, 686]))
  })
})
