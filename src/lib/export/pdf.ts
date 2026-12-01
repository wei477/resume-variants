import { jsPDF } from 'jspdf'
import { toCanvas as htmlToCanvas } from 'html-to-image'
import { collectCss } from '@/lib/render'

const A4 = { w: 210, h: 297 }

/* ----------------------------- 页面栅格化 ----------------------------- */

/**
 * 把一页 DOM 栅格化成 canvas。
 *
 * 为什么自己拼 SVG，而不用现成的 html2canvas / html-to-image：
 * - html2canvas 对 flex / gap / color-mix 支持有限，容易错位；
 * - html-to-image 逐节点内联计算样式，遇到 flex 基线对齐会丢样式。
 * 这里直接把当前文档的完整 CSS 文本塞进 foreignObject，交给浏览器自己排版，
 * 与屏幕上看到的完全一致。注意必须把 .rs-doc 上的主题变量一起带进去。
 */
export async function pageToCanvas(page: HTMLElement, scale = 2): Promise<HTMLCanvasElement> {
  const w = page.offsetWidth
  const h = page.offsetHeight
  // 这段 HTML 会被当作 XML 解析：CSS 里的 & 与 < 必须转义，
  // 页面节点要用 XMLSerializer 序列化（HTML 的 outerHTML 会留下 <img> 这类未闭合标签）
  const css = xmlEscape(collectCss())
  const docStyle = xmlEscape(page.closest('.rs-doc')?.getAttribute('style') ?? '')
  const body = new XMLSerializer().serializeToString(page)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<foreignObject x="0" y="0" width="${w}" height="${h}">
<div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#fff;width:${w}px;height:${h}px;">
<style>${css}</style>
<div class="rs-doc" style="${docStyle}">${body}</div>
</div>
</foreignObject>
</svg>`

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  const img = await loadImage(url)

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建画布上下文')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(scale, scale)
  ctx.drawImage(img, 0, 0, w, h)

  try {
    ctx.getImageData(0, 0, 1, 1)
  } catch {
    throw new Error('canvas-tainted')
  }
  return canvas
}

function xmlEscape(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('SVG 渲染失败'))
    img.src = src
  })
}

/* ----------------------------- 文字层 ----------------------------- */

export interface TextRun {
  text: string
  /** 相对页面左上角，单位 px（CSS 像素） */
  x: number
  y: number
  w: number
  h: number
  /** 字号，px */
  size: number
}

/**
 * 抽取页面上的文字及其位置。
 * 每个文本节点先用整体矩形判断是否单行；多行时逐字测量、按行分组，
 * 这样文字层里一行的内容就是一整段，pdftotext 之类工具能按视觉行还原。
 */
export function collectTextRuns(page: HTMLElement): TextRun[] {
  const pageRect = page.getBoundingClientRect()
  const runs: TextRun[] = []
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const el = node.parentElement
      if (!el) return NodeFilter.FILTER_REJECT
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })

  const range = document.createRange()
  let node = walker.nextNode()
  while (node) {
    const text = node.nodeValue ?? ''
    const parent = node.parentElement
    if (parent) {
      const size = parseFloat(getComputedStyle(parent).fontSize) || 12
      range.selectNodeContents(node)
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5)

      if (rects.length <= 1) {
        const r = rects[0]
        if (r) {
          runs.push({
            text: text.replace(/\s+/g, ' ').trim(),
            x: r.left - pageRect.left,
            y: r.top - pageRect.top,
            w: r.width,
            h: r.height,
            size,
          })
        }
      } else {
        // 多行：逐字取矩形，按行顶部归组
        let lineTop: number | null = null
        let start = 0
        let buf = ''
        let lineRect: DOMRect | null = null
        const flush = () => {
          const t = buf.replace(/\s+/g, ' ').trim()
          if (t && lineRect) {
            runs.push({
              text: t,
              x: lineRect.left - pageRect.left,
              y: lineRect.top - pageRect.top,
              w: lineRect.width,
              h: lineRect.height,
              size,
            })
          }
          buf = ''
          lineRect = null
        }
        for (let i = 0; i < text.length; i += 1) {
          range.setStart(node, i)
          range.setEnd(node, i + 1)
          const r = range.getBoundingClientRect()
          if (r.width === 0 && r.height === 0) continue
          const top = Math.round(r.top * 2) / 2
          if (lineTop === null) {
            lineTop = top
            start = i
          } else if (Math.abs(top - lineTop) > size * 0.6) {
            // 换行了
            range.setStart(node, start)
            range.setEnd(node, i)
            lineRect = range.getBoundingClientRect()
            buf = text.slice(start, i)
            flush()
            lineTop = top
            start = i
          }
        }
        if (lineTop !== null && start < text.length) {
          range.setStart(node, start)
          range.setEnd(node, text.length)
          lineRect = range.getBoundingClientRect()
          buf = text.slice(start)
          flush()
        }
      }
    }
    node = walker.nextNode()
  }
  range.detach?.()
  return runs
}

/* ----------------------------- 中文文字层字体 ----------------------------- */

let cjkFontCache: string | null | undefined

/** 只在需要文字层时加载（1.1MB，不进首屏） */
export async function loadCjkFont(): Promise<string | null> {
  if (cjkFontCache !== undefined) return cjkFontCache
  try {
    const url = `${import.meta.env.BASE_URL}fonts/resume-text-cjk.ttf`
    const res = await fetch(url)
    if (!res.ok) {
      cjkFontCache = null
      return null
    }
    const bytes = new Uint8Array(await res.arrayBuffer())
    let binary = ''
    const chunk = 0x8000
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
    }
    cjkFontCache = btoa(binary)
    return cjkFontCache
  } catch {
    cjkFontCache = null
    return null
  }
}

/* ----------------------------- 生成 PDF ----------------------------- */

export interface PdfBuildResult {
  blob: Blob
  /** 是否成功写入文字层（字体缺失时会退化为纯图片） */
  textLayer: boolean
  linkCount: number
}

export interface PdfBuildOptions {
  scale?: number
  /** 是否写入不可见文字层与链接热区 */
  textLayer?: boolean
}

/**
 * 页面 → A4 PDF。默认三层结构：页面图片 + 不可见文字层 + 链接热区（方案 v2 第 6 节）。
 * 字体加载失败时自动降级为纯图片，调用方需要据此提示用户。
 */
export async function buildPdf(pages: HTMLElement[], opts: PdfBuildOptions = {}): Promise<PdfBuildResult> {
  if (!pages.length) throw new Error('没有可导出的页面')
  const scale = opts.scale ?? 2
  const wantText = opts.textLayer !== false

  const fontBase64 = wantText ? await loadCjkFont() : null
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  let linkCount = 0

  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i]
    if (i > 0) pdf.addPage()

    let canvas: HTMLCanvasElement
    try {
      canvas = await pageToCanvas(page, scale)
    } catch {
      canvas = await htmlToCanvas(page, {
        pixelRatio: scale,
        backgroundColor: '#ffffff',
        skipFonts: true,
        width: page.offsetWidth,
        height: page.offsetHeight,
      })
    }
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, A4.w, A4.h, undefined, 'FAST')

    if (fontBase64) {
      const pxPerMm = page.offsetWidth / A4.w
      if (i === 0) {
        pdf.addFileToVFS('rs-cjk.ttf', fontBase64)
        pdf.addFont('rs-cjk.ttf', 'rsCJK', 'normal')
      }
      pdf.setFont('rsCJK')

      for (const run of collectTextRuns(page)) {
        const sizePt = run.size * 0.75
        if (sizePt < 1 || !run.text) continue
        // 基线大致在行框 78% 处，文字不可见，位置只影响复制/检索的体验
        const x = run.x / pxPerMm
        const y = (run.y + run.h * 0.78) / pxPerMm
        try {
          pdf.setFontSize(sizePt)
          pdf.text(run.text, x, y, { renderingMode: 'invisible', baseline: 'alphabetic' })
        } catch {
          /* 个别字符不在子集内时跳过，不影响其余文字 */
        }
      }

      // 链接热区
      for (const a of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
        const r = a.getBoundingClientRect()
        if (r.width < 1 || r.height < 1) continue
        const pageX = page.getBoundingClientRect()
        try {
          pdf.link(
            (r.left - pageX.left) / pxPerMm,
            (r.top - pageX.top) / pxPerMm,
            r.width / pxPerMm,
            r.height / pxPerMm,
            { url: a.href },
          )
          linkCount += 1
        } catch {
          /* 忽略单条链接失败 */
        }
      }
    }
  }

  return { blob: pdf.output('blob'), textLayer: !!fontBase64, linkCount }
}

/** 兼容旧调用 */
export async function pagesToPdfBlob(pages: HTMLElement[], scale = 2): Promise<Blob> {
  return (await buildPdf(pages, { scale })).blob
}
