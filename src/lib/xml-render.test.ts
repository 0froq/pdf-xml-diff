import { describe, expect, it } from 'vitest'
import { tokenize } from './tokenize.ts'
import { extractXmlTextFromTree } from './xml.ts'
import { renderXmlPage } from './xml-render.ts'
import { parseXml } from './xml-tree.ts'

describe('renderXmlPage', () => {
  it('renders an article page, keeps MathML, and marks every token', () => {
    const xml = `<article>
      <front>
        <article-title>Residual &amp; Forecast</article-title>
        <contrib-group>
          <name><surname>Versaci</surname><given-names>Mario</given-names></name>
          <role>Conceptualization</role>
        </contrib-group>
      </front>
      <body>
        <sec>
          <title>Introduction</title>
          <p>We compute <inline-formula><mml:math><mml:mi>x</mml:mi></mml:math></inline-formula> now &amp; then.</p>
          <table-wrap>
            <caption><p>Caption text</p></caption>
            <table><tbody><tr><td>Cell</td></tr></tbody></table>
          </table-wrap>
        </sec>
      </body>
    </article>`

    const root = parseXml(xml)
    const text = extractXmlTextFromTree(root)
    const tokens = tokenize(text)
    const kinds = tokens.map((_, index) => (index === 0 ? 'equal' : 'mismatch')) as (
      | 'equal'
      | 'mismatch'
    )[]
    const page = renderXmlPage(root, kinds)

    expect(page.tokenCount).toBe(tokens.length)
    expect(page.html).toContain('<math>')
    expect(page.html).toContain('<table class="jx-table">')
    expect(page.html).not.toContain('Conceptualization')
    expect(page.html).toContain('jx-equal')
    expect(page.html).toContain('jx-mismatch')
    expect(page.html).toContain('&amp;')
    expect(page.html).not.toContain('&amp;amp;')
    expect(page.html).toContain('>Residual<')
    expect(page.html).toContain('>We<')
    expect(page.html).toContain('>compute<')
  })

  it('escapes text nodes and skips TeX fallbacks', () => {
    const xml = `<article><body><p>A &lt; B <tex-math>\\alpha</tex-math></p></body></article>`
    const root = parseXml(xml)
    const page = renderXmlPage(root, ['equal', 'equal'])
    expect(page.html).toContain('&lt;')
    expect(page.html).not.toContain('alpha')
    expect(page.tokenCount).toBe(2)
  })
})
