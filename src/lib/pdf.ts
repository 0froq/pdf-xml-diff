import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { buildPdfText, type PdfTextItem } from './pdf-layout.ts'

GlobalWorkerOptions.workerSrc = workerUrl

interface TextContentItemLike {
  str?: string
  transform?: number[]
  width?: number
  height?: number
  hasEOL?: boolean
}

export async function extractPdfText(data: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  const loadingTask = getDocument({ data: bytes, useSystemFonts: true })
  const document = await loadingTask.promise
  const pages: PdfTextItem[][] = []

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      const items: PdfTextItem[] = []
      for (const raw of content.items) {
        if (!('str' in raw)) continue
        const item = raw as TextContentItemLike
        items.push({
          str: item.str ?? '',
          transform: item.transform ?? [],
          width: item.width ?? 0,
          height: item.height ?? 0,
          hasEOL: item.hasEOL ?? false,
        })
      }
      pages.push(items)
      page.cleanup()
    }
  } finally {
    await loadingTask.destroy()
  }

  return buildPdfText(pages)
}
