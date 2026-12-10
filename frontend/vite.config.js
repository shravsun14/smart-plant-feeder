import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

// Personal details live in git-ignored files (e.g. src/site.config.js).
// When one is missing (e.g. in a fresh clone from GitHub), the committed
// *.example.js twin with placeholder values is used instead.
const privateOrExample = (name) => {
  const real = path.resolve(here, `src/${name}.js`)
  return fs.existsSync(real) ? real : path.resolve(here, `src/${name}.example.js`)
}

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export default defineConfig(async () => {
  const siteConfig = privateOrExample('site.config')
  const site = (await import(pathToFileURL(siteConfig).href)).default
  return {
    plugins: [
      react(),
      {
        // Replaces __SITE_TITLE__ / __SITE_DESCRIPTION__ in index.html with site.meta values
        name: 'site-meta',
        transformIndexHtml: (html) =>
          html.replace(/__SITE_([A-Z]+)__/g, (_, key) => escapeHtml(site.meta?.[key.toLowerCase()])),
      },
    ],
    resolve: { alias: { '@site': siteConfig } },
  }
})
