export interface Token {
  raw: string
  normalized: string
  start: number
  end: number
}

const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu

export function normalizeToken(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/['’-]/g, '')
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  TOKEN_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null = TOKEN_PATTERN.exec(text)
  while (match) {
    const raw = match[0]
    const normalized = normalizeToken(raw)
    if (normalized) {
      tokens.push({ raw, normalized, start: match.index, end: match.index + raw.length })
    }
    match = TOKEN_PATTERN.exec(text)
  }
  return tokens
}
