import { describe, expect, it } from 'vitest'
import { alignTexts } from './align.ts'

describe('alignTexts', () => {
  it('skips an unmatched formula region and resumes at the next matching text', () => {
    const xml = 'We compute the residual with a fixed axis and then evaluate the forecast error.'
    const pdf =
      'We compute the residual with a fixed axis d t = P L t + u t and then evaluate the forecast error.'
    const result = alignTexts(xml, pdf, { minEqualTokens: 2 })
    const equalBlocks = result.blocks.filter(block => block.kind === 'equal')
    const mismatchBlocks = result.blocks.filter(block => block.kind === 'mismatch')
    expect(equalBlocks.length).toBeGreaterThanOrEqual(2)
    expect(equalBlocks[0]?.xmlText).toContain('We compute the residual')
    expect(equalBlocks.at(-1)?.xmlText).toContain('evaluate the forecast error')
    expect(mismatchBlocks.some(block => block.pdfText.includes('d t = P L t + u t'))).toBe(true)
  })

  it('folds short accidental matches inside a noisy region into the mismatch', () => {
    const xml = 'alpha beta gamma delta epsilon'
    const pdf = 'alpha beta noise one two gamma delta noise three epsilon'
    const loose = alignTexts(xml, pdf, { minEqualTokens: 1 })
    const strict = alignTexts(xml, pdf, { minEqualTokens: 3 })
    expect(strict.blocks.filter(block => block.kind === 'mismatch').length).toBeLessThanOrEqual(
      loose.blocks.filter(block => block.kind === 'mismatch').length,
    )
    expect(strict.stats.matchedTokens).toBeLessThan(loose.stats.matchedTokens)
  })

  it('reports match ratios for both documents', () => {
    const result = alignTexts('one two three four', 'one two three four five')
    expect(result.stats.xmlTokens).toBe(4)
    expect(result.stats.pdfTokens).toBe(5)
    expect(result.stats.xmlMatchedRatio).toBe(1)
    expect(result.stats.pdfMatchedRatio).toBe(0.8)
    expect(result.pdfTokenKinds).toEqual(['equal', 'equal', 'equal', 'equal', 'mismatch'])
    expect(result.xmlTokenKinds).toEqual(['equal', 'equal', 'equal', 'equal'])
  })

  it('handles empty input', () => {
    const result = alignTexts('', '')
    expect(result.blocks).toEqual([])
    expect(result.stats.matchedTokens).toBe(0)
  })
})
