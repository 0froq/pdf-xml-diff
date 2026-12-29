import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { buildPdfTextDocument, type PdfTextItem, type PdfTextRun } from './pdf-layout.ts'

GlobalWorkerOptions.workerSrc = workerUrl

interface TextContentItemLike {
  str?: string
  transform?: number[]
  width?: number
  height?: number
  hasEOL?: boolean
}

export interface LoadedPdf {
  document: PDFDocumentProxy
  loadingTask: PDFDocumentLoadingTask
  pageCount: number
  text: string
  runs: PdfTextRun[]
}

export async function loadPdf(data: ArrayBuffer | Uint8Array): Promise<LoadedPdf> {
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
  } catch (error) {
    await loadingTask.destroy()
    throw error
  }

  const documentText = buildPdfTextDocument(pages)
  return {
    document,
    loadingTask,
    pageCount: document.numPages,
    text: documentText.text,
    runs: documentText.runs,
  }
}

export async function destroyPdf(loaded: LoadedPdf): Promise<void> {
  await loaded.loadingTask.destroy()
}
