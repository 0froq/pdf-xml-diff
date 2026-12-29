import { defineConfig } from 'void/config'

export default defineConfig({
  target: 'cloudflare',
  inference: {
    appType: 'static',
    outputDir: 'dist',
    build: 'pnpm build',
  },
  cloudflare: {
    name: 'pdf-xml-diff',
    account_id: '9780854572847b5ed0aa040c4d511043',
    routes: [{ pattern: 'compare.froq.me', custom_domain: true }],
    workers_dev: false,
    preview_urls: true,
    compatibility_date: '2026-12-01',
    compatibility_flags: ['nodejs_compat'],
    observability: {
      enabled: true,
      traces: { enabled: true },
    },
  },
})
