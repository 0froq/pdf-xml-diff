export interface XmlText {
  type: 'text'
  text: string
}

export interface XmlElement {
  type: 'element'
  name: string
  local: string
  attrs: Record<string, string>
  children: XmlNode[]
}

export type XmlNode = XmlText | XmlElement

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

export function localName(name: string): string {
  const index = name.lastIndexOf(':')
  return (index === -1 ? name : name.slice(index + 1)).toLowerCase()
}

export function decodeEntities(text: string): string {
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

function appendText(parent: XmlElement, text: string): void {
  if (!text) return
  const last = parent.children[parent.children.length - 1]
  if (last?.type === 'text') {
    last.text += text
    return
  }
  parent.children.push({ type: 'text', text })
}

function parseAttributes(rest: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const pattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/g
  let match: RegExpExecArray | null = pattern.exec(rest)
  while (match) {
    const name = (match[1] ?? '').toLowerCase()
    const value = match[2] ?? match[3] ?? match[4] ?? ''
    if (name) attrs[name] = decodeEntities(value)
    match = pattern.exec(rest)
  }
  return attrs
}

export function parseXml(xml: string): XmlElement {
  const root: XmlElement = {
    type: 'element',
    name: '#document',
    local: '#document',
    attrs: {},
    children: [],
  }
  const stack: XmlElement[] = [root]
  let index = 0

  const current = (): XmlElement => stack[stack.length - 1] ?? root

  while (index < xml.length) {
    const lt = xml.indexOf('<', index)
    if (lt === -1) {
      appendText(current(), decodeEntities(xml.slice(index)))
      break
    }
    if (lt > index) appendText(current(), decodeEntities(xml.slice(index, lt)))

    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      index = end === -1 ? xml.length : end + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      const text = xml.slice(lt + 9, end === -1 ? xml.length : end)
      appendText(current(), text)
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
      const name = localName(rawTag.slice(1).trim())
      for (let depth = stack.length - 1; depth >= 1; depth -= 1) {
        if (stack[depth]?.local === name) {
          stack.length = depth
          break
        }
      }
      continue
    }

    const selfClosing = rawTag.trimEnd().endsWith('/')
    const nameMatch = /^([^\s/>]+)/.exec(rawTag)
    const name = (nameMatch?.[1] ?? '').toLowerCase()
    if (!name) continue
    const rest = rawTag.slice(nameMatch?.[0].length ?? 0)
    const element: XmlElement = {
      type: 'element',
      name,
      local: localName(name),
      attrs: parseAttributes(rest),
      children: [],
    }
    current().children.push(element)
    if (!selfClosing) stack.push(element)
  }

  return root
}
