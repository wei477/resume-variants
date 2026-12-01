import { collectCss } from './render'

const PRINT_CSS = `
@page { size: A4; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.rs-page {
  box-shadow: none !important;
  border: none !important;
  border-radius: 0 !important;
  margin: 0 !important;
  break-inside: avoid;
  page-break-inside: avoid;
}
.rs-measure { display: none !important; }
`

/**
 * 浏览器打印通道：把页面节点放进隐藏 iframe，直接调用系统打印。
 * - 优点：输出矢量文字，可选中、可复制，体积小
 * - 用户在弹出的打印对话框里选择「另存为 PDF」即可得到 A4 文件
 */
export async function printNodes(nodes: HTMLElement[], docTitle: string): Promise<void> {
  if (!nodes.length) throw new Error('没有可打印的内容')

  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (!doc || !win) {
    iframe.remove()
    throw new Error('无法创建打印容器')
  }

  doc.open()
  doc.write(
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHtml(docTitle)}</title>` +
      `<style>${collectCss()}</style><style>${PRINT_CSS}</style></head><body></body></html>`,
  )
  doc.close()

  for (const node of nodes) {
    doc.body.appendChild(node.cloneNode(true))
  }

  await new Promise((r) => setTimeout(r, 350))

  win.focus()
  win.print()

  // 打印对话框关闭后再清理；给足时间，避免部分浏览器打印中被移除
  setTimeout(() => iframe.remove(), 60_000)
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}
