import path from 'path'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { writeFileSync } from 'node:fs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (mode === 'production') {
    if (!env.VITE_SUPABASE_PROJECT_ID?.trim() || !env.VITE_SUPABASE_ANON_KEY?.trim()) {
      throw new Error(
        'Production build requires VITE_SUPABASE_PROJECT_ID and VITE_SUPABASE_ANON_KEY (e.g. in .env.production or CI secrets).',
      )
    }
  }

  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'html-and-seo-site-url',
        transformIndexHtml(html: string) {
          return html.replace(/__SITE_URL__/g, siteUrl)
        },
        writeBundle(options: { dir?: string }) {
          const outDir = options.dir ?? path.resolve(process.cwd(), 'dist')
          const robots = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`
          const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`
          writeFileSync(path.join(outDir, 'robots.txt'), robots)
          writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap)
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },

    assetsInclude: ['**/*.svg', '**/*.csv'],
  }
})
