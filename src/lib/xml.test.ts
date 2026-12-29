import { describe, expect, it } from 'vitest'
import { extractXmlText } from './xml.ts'

describe('extractXmlText', () => {
  it('drops MathML and keeps the surrounding words separated', () => {
    const xml = `<article><body><p>the state<inline-formula><mml:math>
      <mml:mi>x</mml:mi><mml:mo>+</mml:mo><mml:mn>1</mml:mn>
    </mml:math></inline-formula>changes</p></body></article>`
    expect(extractXmlText(xml)).toBe('the state changes')
  })

  it('decodes entities and separates block elements', () => {
    const xml = `<article><body><title>Results &amp; Discussion</title>
      <p>MAE &lt; 1 &gt; 0</p></body></article>`
    expect(extractXmlText(xml)).toBe('Results & Discussion\nMAE < 1 > 0')
  })

  it('ignores comments, doctype and credit roles', () => {
    const xml = `<?xml version="1.0"?>
      <!DOCTYPE article [<!ENTITY x "y">]>
      <!-- note -->
      <article><front><contrib-group><name><surname>Versaci</surname>
      <given-names>Mario</given-names></name>
      <role>Conceptualization</role></contrib-group></front>
      <body><p>Text</p></body></article>`
    expect(extractXmlText(xml)).toBe('Versaci\nMario\nText')
  })
})
