export interface PdfTextItem {
  str: string
  transform: number[]
  width: number
  height: number
  hasEOL?: boolean
}

export interface PdfLine {
  text: string
  y: number
  height: number
  paragraphBreak: boolean
}

function flushLine(
  lines: PdfLine[],
  parts: string[],
  lineY: number,
  lineHeight: number,
  previous: { y: number; height: number } | null,
): { y: number; height: number } | null {
  const text = parts.join('').replace(/\s+/g, ' ').trim()
  if (!text) return previous
  const paragraphBreak =
    previous !== null && previous.y - lineY > Math.max(previous.height, lineHeight) * 1.7
  lines.push({ text, y: lineY, height: lineHeight, paragraphBreak })
  return { y: lineY, height: lineHeight }
}

export function itemsToLines(items: PdfTextItem[]): PdfLine[] {
  const lines: PdfLine[] = []
  let parts: string[] = []
  let lineY = 0
  let lineHeight = 10
  let lineHasText = false
  let lastEnd: number | null = null
  let previous: { y: number; height: number } | null = null

  const flush = (): void => {
    previous = flushLine(lines, parts, lineY, lineHeight, previous)
    parts = []
    lineHasText = false
    lastEnd = null
  }

  for (const item of items) {
    const str = item.str ?? ''
    const x = item.transform?.[4] ?? 0
    const y = item.transform?.[5] ?? 0
    const height = item.height || Math.abs(item.transform?.[3] ?? 0) || 10

    if (str.length > 0) {
      if (!lineHasText) {
        lineY = y
        lineHeight = height
      } else if (Math.abs(y - lineY) > Math.max(height, lineHeight) * 0.8) {
        flush()
        lineY = y
        lineHeight = height
      }

      const previousText = parts[parts.length - 1] ?? ''
      if (lineHasText && lastEnd !== null && !/\s$/.test(previousText) && !/^\s/.test(str)) {
        const gap = x - lastEnd
        if (gap > Math.max(1, Math.min(height, lineHeight) * 0.18)) parts.push(' ')
      }

      parts.push(str)
      lastEnd = x + (item.width || 0)
      lineHasText = true
    }

    if (item.hasEOL) flush()
  }
  flush()
  return lines
}

function normalizedKey(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim()
}

function isPageNumberLine(text: string): boolean {
  return /^\d+\s*(?:of|\/)\s*\d+$/i.test(text) || /^page\s+\d+$/i.test(text)
}

export function filterRepeatedLines(pages: PdfLine[][]): PdfLine[][] {
  const pageCount = pages.length
  const frequency = new Map<string, number>()
  for (const lines of pages) {
    for (const line of lines) {
      const key = normalizedKey(line.text)
      frequency.set(key, (frequency.get(key) ?? 0) + 1)
    }
  }
  const threshold = Math.max(2, Math.ceil(pageCount * 0.5))
  return pages.map(lines =>
    lines.filter(line => {
      if (isPageNumberLine(line.text)) return false
      if (pageCount >= 4 && (frequency.get(normalizedKey(line.text)) ?? 0) >= threshold) {
        return false
      }
      return true
    }),
  )
}

export function buildPdfText(pages: PdfTextItem[][]): string {
  const linePages = filterRepeatedLines(pages.map(itemsToLines))
  const pageTexts: string[] = []

  for (const lines of linePages) {
    let text = ''
    for (const line of lines) {
      if (!text) {
        text = line.text
      } else if (/[\p{L}]-$/u.test(text) && /^[\p{L}]/u.test(line.text)) {
        text = text.slice(0, -1) + line.text
      } else if (line.paragraphBreak) {
        text += `\n\n${line.text}`
      } else {
        text += ` ${line.text}`
      }
    }
    if (text) pageTexts.push(text)
  }

  return pageTexts.join('\n\n').trim()
}
