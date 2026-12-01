import { collectCss, renderTemplatePages } from '@/lib/render'
import type { JobVersion, ResumeData, SectionKey, TemplateMeta, ThemeConfig } from '@/types/resume'

export interface HtmlBuildOptions {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  meta: TemplateMeta
}

/**
 * 单文件 HTML：把模板渲染结果连同完整 CSS 一起内联。
 * 打开即所见，双击即可打印成 PDF，也可以直接投到任意静态托管上做在线简历。
 * 与 PDF 的差别只是「没有栅格化」，排版 100% 一致。
 */
export async function buildHtmlFile(opts: HtmlBuildOptions): Promise<Blob> {
  const { pages, dispose } = await renderTemplatePages({
    data: opts.data,
    theme: opts.theme,
    sectionOrder: opts.sectionOrder,
    job: opts.job,
    templateId: opts.meta.id,
  })

  try {
    const css = collectCss()
    const docStyle = pages[0]?.closest('.rs-doc')?.getAttribute('style') ?? ''
    const body = pages.map((p) => p.outerHTML).join('\n')

    const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(opts.data.basics.name || '简历')} · ${escapeHtml(opts.meta.name)}</title>
<meta name="generator" content="简历分身 Resume Variants">
<style>
${css}
</style>
<style>
  html, body { margin: 0; padding: 0; background: #eef0f4; }
  body { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 24px 12px; }
  .rs-page { box-shadow: 0 2px 12px rgba(15,23,42,.14); }
  @media print {
    @page { size: A4; margin: 0; }
    body { background: #fff; padding: 0; gap: 0; }
    .rs-page { box-shadow: none; }
  }
</style>
</head>
<body>
<div class="rs-doc" style='${docStyle}'>
${body}
</div>
</body>
</html>`
    return new Blob([html], { type: 'text/html;charset=utf-8' })
  } finally {
    dispose()
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}
