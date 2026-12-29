# pdf-xml-diff

Compare the text of a PDF and its JATS XML, skipping regions that do not match
(such as formulas) and resuming at the next consistent text. Matched text is
highlighted green. Unmatched text can be shown in red.

## Development

```sh
pnpm install
pnpm dev
```

`pnpm check` runs lint, format check, and typecheck. `pnpm test` runs the
alignment tests.
