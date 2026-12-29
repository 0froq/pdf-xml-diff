import { localName, parseXml, type XmlElement, type XmlNode } from './xml-tree.ts'

export const XML_SKIP_TAGS = new Set(['math', 'tex-math', 'role', 'contrib-id'])

const BLOCK_TAGS = new Set([
  'article',
  'front',
  'body',
  'back',
  'sec',
  'title',
  'article-title',
  'abstract',
  'p',
  'label',
  'caption',
  'table-wrap',
  'table',
  'thead',
  'tbody',
  'tr',
  'td',
  'th',
  'list',
  'list-item',
  'disp-formula',
  'fig',
  'ref-list',
  'ref',
  'mixed-citation',
  'element-citation',
  'ack',
  'app',
  'app-group',
  'notes',
  'fn',
  'statement',
  'kwd-group',
  'kwd',
  'contrib-group',
  'aff',
  'author-notes',
  'name',
  'surname',
  'given-names',
  'source',
  'year',
  'volume',
  'issue',
  'fpage',
  'lpage',
  'article-meta',
  'title-group',
  'pub-date',
  'journal-meta',
  'article-id',
  'subj-group',
  'subject',
  'funding-group',
  'funding-statement',
  'license-p',
])

function normalizeXmlWhitespace(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

function walk(node: XmlNode, out: string[]): void {
  if (node.type === 'text') {
    out.push(` ${node.text} `)
    return
  }
  const local = localName(node.name)
  if (XML_SKIP_TAGS.has(local)) {
    out.push(' ')
    return
  }
  const block = BLOCK_TAGS.has(local)
  if (block) out.push('\n')
  for (const child of node.children) walk(child, out)
  if (block) out.push('\n')
}

export function extractXmlTextFromTree(root: XmlElement): string {
  const out: string[] = []
  walk(root, out)
  return normalizeXmlWhitespace(out.join(''))
}

/**
 * Extract readable text from a JATS or generic XML document.
 * MathML and TeX fallbacks are dropped, so formulas do not pollute the alignment.
 */
export function extractXmlText(xml: string): string {
  return extractXmlTextFromTree(parseXml(xml))
}
