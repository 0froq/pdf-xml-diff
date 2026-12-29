import { describe, expect, it } from 'vitest'
import { buildPdfText, filterRepeatedLines, itemsToLines, type PdfTextItem } from './pdf-layout.ts'

function item(str: string, x: number, y: number, width = str.length * 5): PdfTextItem {
  return {
    str,
    transform: [10, 0, 0, 10, x, y],
    width,
    height: 10,
    hasEOL: false,
  }
}

describe('itemsToLines', () => {
  it('joins items on one line and splits on EOL', () => {
    const lines = itemsToLines([
      { ...item('Forecasting', 35, 800, 37), hasEOL: false },
      item(' ', 73, 800, 2),
      { ...item('2026', 75, 800, 16), hasEOL: true },
      { ...item('1. Introduction', 166, 760, 82), hasEOL: true },
    ])
    expect(lines.map(line => line.text)).toEqual(['Forecasting 2026', '1. Introduction'])
  })

  it('adds a space when the horizontal gap is wide', () => {
    const lines = itemsToLines([item('state', 100, 700, 25), item('changes', 140, 700, 35)])
    expect(lines[0]?.text).toBe('state changes')
  })

  it('marks a paragraph break after a large vertical gap', () => {
    const lines = itemsToLines([
      { ...item('first line', 100, 700, 50), hasEOL: true },
      { ...item('next line', 100, 686, 45), hasEOL: true },
      { ...item('new paragraph', 100, 650, 60), hasEOL: true },
    ])
    expect(lines.map(line => line.paragraphBreak)).toEqual([false, false, true])
  })
})

describe('filterRepeatedLines', () => {
  it('removes repeated headers and page numbers', () => {
    const pages = [
      [
        { text: 'Journal header', y: 800, height: 10, paragraphBreak: false, runs: [] },
        { text: 'Body one', y: 700, height: 10, paragraphBreak: false, runs: [] },
      ],
      [
        { text: 'Journal header', y: 800, height: 10, paragraphBreak: false, runs: [] },
        { text: '2 of 2', y: 790, height: 10, paragraphBreak: false, runs: [] },
        { text: 'Body two', y: 700, height: 10, paragraphBreak: false, runs: [] },
      ],
      [
        { text: 'Journal header', y: 800, height: 10, paragraphBreak: false, runs: [] },
        { text: 'Body three', y: 700, height: 10, paragraphBreak: false, runs: [] },
      ],
      [
        { text: 'Journal header', y: 800, height: 10, paragraphBreak: false, runs: [] },
        { text: 'Body four', y: 700, height: 10, paragraphBreak: false, runs: [] },
      ],
    ]
    const filtered = filterRepeatedLines(pages)
    expect(filtered.flat().map(line => line.text)).toEqual([
      'Body one',
      'Body two',
      'Body three',
      'Body four',
    ])
  })
})

describe('buildPdfText', () => {
  it('joins hyphenated line breaks and pages', () => {
    const pages: PdfTextItem[][] = [
      [
        { ...item('informa-', 100, 700, 40), hasEOL: true },
        { ...item('tion', 100, 686, 20), hasEOL: true },
      ],
      [{ ...item('next page', 100, 700, 45), hasEOL: true }],
    ]
    expect(buildPdfText(pages)).toBe('information\n\nnext page')
  })
})
