# pdf-xml-diff

Compare the text of a PDF and its JATS XML. Formulas and other regions that
cannot be matched are skipped, and the alignment resumes at the next consistent
text. Matched text is highlighted green. Unmatched text can be shown in red.

Both files are parsed in the browser. Nothing is uploaded to a server.

## Development

```sh
pnpm install
pnpm dev
```

`pnpm check` runs lint, format check, and typecheck. `pnpm test` runs the
alignment tests. `pnpm build` writes the static app to `dist/`.

## Deploy

Production is deployed with Void to https://compare.froq.me:

```sh
pnpm deploy
```

Pushing to `main` also triggers a Cloudflare Workers Builds deployment for the
`pdf-xml-diff` Worker. Workers Builds uses the GitHub connection, with build
command empty, deploy command `pnpm exec void deploy --platform cloudflare`,
and `NODE_VERSION=24.22.1`.

## How matching works

- XML text is extracted without MathML or TeX formula content.
- PDF text is rebuilt from pdf.js text items. Repeated running headers, footers,
  and page numbers are removed.
- Both texts are tokenized and normalized (case, ligatures, accents, hyphens).
- A word-level diff aligns the streams. Equal runs shorter than the configured
  minimum are folded into the surrounding mismatch, so small accidental matches
  inside a formula do not break the surrounding text into noise.
- The left pane renders the PDF pages with pdf.js and overlays matched and
  mismatched token highlights. The right pane renders the JATS XML as a formatted
  article page, including tables, references, and native MathML, with the same
  colors. PDF pages render lazily as they enter the scroll area.
