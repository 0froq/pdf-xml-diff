const SKIP_TAGS = new Set(['math', 'tex-math', 'role', 'contrib-id'])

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

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  minus: '−',
  times: '×',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
}

interface StackEntry {
  name: string
  skipped: boolean
}

function localName(name: string): string {
  const index = name.lastIndexOf(':')
  return index === -1 ? name : name.slice(index + 1)
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : match
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match
  })
}

function normalizeXmlWhitespace(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

/**
 * Extract readable text from a JATS or generic XML document.
 * MathML and TeX fallbacks are dropped, so formulas do not pollute the alignment.
 */
export function extractXmlText(xml: string): string {
  const out: string[] = []
  const stack: StackEntry[] = []
  let skipDepth = 0
  let index = 0

  const appendText = (raw: string): void => {
    if (skipDepth > 0 || !raw) return
    out.push(decodeEntities(raw))
  }

  while (index < xml.length) {
    const lt = xml.indexOf('<', index)
    if (lt === -1) {
      appendText(xml.slice(index))
      break
    }
    if (lt > index) appendText(xml.slice(index, lt))

    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      index = end === -1 ? xml.length : end + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      if (skipDepth === 0) out.push(xml.slice(lt + 9, end === -1 ? xml.length : end))
      index = end === -1 ? xml.length : end + 3
      continue
    }
    if (xml.startsWith('<?', lt)) {
      const end = xml.indexOf('?>', lt + 2)
      index = end === -1 ? xml.length : end + 2
      continue
    }
    if (xml.startsWith('<!', lt)) {
      let cursor = lt + 2
      let bracketDepth = 0
      let quote = ''
      while (cursor < xml.length) {
        const char = xml[cursor] ?? ''
        if (quote) {
          if (char === quote) quote = ''
        } else if (char === '"' || char === "'") {
          quote = char
        } else if (char === '[') {
          bracketDepth += 1
        } else if (char === ']') {
          bracketDepth = Math.max(0, bracketDepth - 1)
        } else if (char === '>' && bracketDepth === 0) {
          cursor += 1
          break
        }
        cursor += 1
      }
      index = cursor
      continue
    }

    let cursor = lt + 1
    let quote = ''
    while (cursor < xml.length) {
      const char = xml[cursor] ?? ''
      if (quote) {
        if (char === quote) quote = ''
      } else if (char === '"' || char === "'") {
        quote = char
      } else if (char === '>') {
        break
      }
      cursor += 1
    }
    const rawTag = xml.slice(lt + 1, cursor)
    index = cursor + 1

    if (rawTag.startsWith('/')) {
      const name = rawTag.slice(1).trim().toLowerCase()
      const entry = stack.pop()
      if (entry?.skipped) {
        skipDepth = Math.max(0, skipDepth - 1)
        if (skipDepth === 0) out.push(' ')
      }
      if (BLOCK_TAGS.has(localName(name))) out.push('\n')
      continue
    }

    const selfClosing = rawTag.trimEnd().endsWith('/')
    const nameMatch = /^([^\s/>]+)/.exec(rawTag)
    const name = (nameMatch?.[1] ?? '').toLowerCase()
    const local = localName(name)
    const isBlock = BLOCK_TAGS.has(local)
    const skips = skipDepth > 0 || SKIP_TAGS.has(local)

    if (skips) {
      if (skipDepth === 0) out.push(' ')
    } else if (isBlock) {
      out.push('\n')
    }

    if (!selfClosing) {
      stack.push({ name, skipped: skips })
      if (skips) skipDepth += 1
    } else if (isBlock && !skips) {
      out.push('\n')
    }
  }

  return normalizeXmlWhitespace(out.join(''))
}
