import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

function fillCashfreePlaceholders(html, env) {
  return html
    .replaceAll('%VITE_CASHFREE_APP_ID%', env.VITE_CASHFREE_APP_ID || '')
    .replaceAll('%VITE_CASHFREE_SECRET_KEY%', env.VITE_CASHFREE_SECRET_KEY || '')
}

function injectRedjinniCashfreeEnv() {
  let env = {}
  let outFile = ''
  return {
    name: 'inject-redjinni-cashfree-env',
    configResolved(config) {
      env = loadEnv(config.mode, config.root, 'VITE_')
      outFile = path.resolve(config.root, config.build.outDir, 'redjinni.html')
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = String(req.url || '').split('?')[0]
        if (pathname !== '/redjinni.html') return next()
        const file = path.resolve(server.config.root, 'public/redjinni.html')
        const html = fillCashfreePlaceholders(fs.readFileSync(file, 'utf8'), env)
        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(html)
      })
    },
    closeBundle() {
      if (!outFile || !fs.existsSync(outFile)) return
      const html = fillCashfreePlaceholders(fs.readFileSync(outFile, 'utf8'), env)
      fs.writeFileSync(outFile, html)
    },
  }
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    injectRedjinniCashfreeEnv(),
  ],
})