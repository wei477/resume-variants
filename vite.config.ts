import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

/**
 * GitHub Pages 部署配套（仅生产构建生效）：
 * 1. 注入 CSP —— 默认禁止一切对外请求，让「不上传」可被验证；
 *    只有 VITE_AI_ENABLED=true 时才放行 Anthropic（自带 Key 的浏览器直连需要）。
 * 2. 生成 404.html，作为刷新深层链接时的回退。
 */
function pagesPlugin(aiEnabled: boolean): Plugin {
  return {
    name: 'resume-variants:pages',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        `connect-src 'self'${aiEnabled ? ' https://api.anthropic.com' : ''}`,
        "worker-src 'self'",
        "base-uri 'self'",
        "form-action 'none'",
        "object-src 'none'",
      ].join('; ')
      return html.replace(
        '</head>',
        `  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  </head>`,
      )
    },
    closeBundle() {
      const index = path.join(rootDir, 'dist', 'index.html')
      const fallback = path.join(rootDir, 'dist', '404.html')
      if (fs.existsSync(index)) fs.copyFileSync(index, fallback)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '')
  const aiEnabled = env.VITE_AI_ENABLED === 'true'

  return {
    // 项目页部署时设置 BASE_PATH=/resume-variants/；绑定自定义域名可留空
    base: env.BASE_PATH || '/',
    plugins: [react(), pagesPlugin(aiEnabled)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      proxy: {
        // 可选的自托管 AI 转发服务（node server/index.mjs）。纯静态部署时用不到。
        '/api': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1200,
    },
  }
})
