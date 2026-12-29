export interface PdfTextItem {
  str: string
  transform: number[]
  width: number
  height: number
  hasEOL?: boolean
}

export interface PdfRect {
  page: number
  x: number
  baseline: number
  width: number
  height: number
}

export interface PdfLineRun {
  start: number
  end: number
  rect: PdfRect
}

export interface PdfLine {
  text: string
  y: number
  height: number
  paragraphBreak: boolean
  runs: PdfLineRun[]
}

export interface PdfTextRun {
  start: number
  end: number
  rect: PdfRect
}

export interface PdfTextDocument {
  text: string
  runs: PdfTextRun[]
}

function flushLine(
  lines: PdfLine[],
  lineText: string,
  lineRuns: PdfLineRun[],
  lineY: number,
  lineHeight: number,
  previous: { y: number; height: number } | null,
): { y: number; height: number } | null {
  const leading = lineText.length - lineText.trimStart().length
  const trailing = lineText.length - lineText.trimEnd().length
  const end = lineText.length - trailing
  const text = lineText.slice(leading, end)
  if (!text) return previous

  const paragraphBreak =
    previous !== null && previous.y - lineY > Math.max(previous.height, lineHeight) * 1.7
  const runs: PdfLineRun[] = []
  for (const run of lineRuns) {
    const start = Math.max(0, run.start - leading)
    const runEnd = Math.min(text.length, run.end - leading)
    if (runEnd > start) runs.push({ start, end: runEnd, rect: run.rect })
  }
  lines.push({ text, y: lineY, height: lineHeight, paragraphBreak, runs })
  return { y: lineY, height: lineHeight }
}

export function itemsToLines(items: PdfTextItem[], page = 0): PdfLine[] {
  const lines: PdfLine[] = []
  let lineText = ''
  let lineRuns: PdfLineRun[] = []
  let lineY = 0
  let lineHeight = 10
  let lineHasText = false
  let lastEnd: number | null = null
  let previous: { y: number; height: number } | null = null

  const flush = (): void => {
    previous = flushLine(lines, lineText, lineRuns, lineY, lineHeight, previous)
    lineText = ''
    lineRuns = []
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

      if (lineHasText && lastEnd !== null && !/\s$/.test(lineText) && !/^\s/.test(str)) {
        const gap = x - lastEnd
        if (gap > Math.max(1, Math.min(height, lineHeight) * 0.18)) lineText += ' '
      }

      const start = lineText.length
      lineText += str
      if (str.trim().length > 0) {
        lineRuns.push({
          start,
          end: lineText.length,
          rect: {
            page,
            x,
            baseline: y,
            width: item.width || str.length * height * 0.5,
            height,
          },
        })
      }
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

export function buildPdfTextDocument(pages: PdfTextItem[][]): PdfTextDocument {
  const linePages = filterRepeatedLines(pages.map((items, page) => itemsToLines(items, page)))
  let text = ''
  const runs: PdfTextRun[] = []

  const appendLine = (line: PdfLine): void => {
    const base = text.length
    text += line.text
    for (const run of line.runs) {
      runs.push({
        start: base + run.start,
        end: base + run.end,
        rect: run.rect,
      })
    }
  }

  const removeLastChar = (): void => {
    const newLength = text.length - 1
    text = text.slice(0, newLength)
    while (runs.length > 0) {
      const last = runs[runs.length - 1]
      if (!last) break
      if (last.start >= newLength) {
        runs.pop()
        continue
      }
      if (last.end > newLength) last.end = newLength
      break
    }
  }

  let firstLine = true
  for (const lines of linePages) {
    let firstInPage = true
    for (const line of lines) {
      if (firstLine) {
        appendLine(line)
        firstLine = false
        firstInPage = false
        continue
      }

      if (/[\p{L}]-$/u.test(text) && /^[\p{L}]/u.test(line.text)) {
        removeLastChar()
        appendLine(line)
      } else if (firstInPage || line.paragraphBreak) {
        text += '\n\n'
        appendLine(line)
      } else {
        text += ' '
        appendLine(line)
      }
      firstInPage = false
    }
  }

  return { text: text.trim(), runs }
}

export function buildPdfText(pages: PdfTextItem[][]): string {
  return buildPdfTextDocument(pages).text
}
