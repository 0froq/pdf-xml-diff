import vue from '@vitejs/plugin-vue'
import { defineConfig, globalIgnores, recommended } from 'oxlint-flat-config/vite-plus'

export default defineConfig({
  plugins: [vue()],
  fmt: {
    semi: false,
    singleQuote: true,
    arrowParens: 'avoid',
    singleAttributePerLine: true,
    ignorePatterns: ['vendor/ui/**'],
  },
  lint: [
    globalIgnores(['dist', 'coverage', 'vendor/ui']),
    recommended,
    {
      name: 'base',
      options: { typeAware: true, typeCheck: true },
      rules: { 'no-console': 'warn' },
    },
    {
      name: 'tests',
      files: ['**/*.test.ts'],
      rules: { 'no-console': 'off' },
    },
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
