import { renderTemplatePages } from '@/lib/render'
import { safeFileName } from '@/lib/utils'
import { themeForTemplate } from '@/lib/theme'
import { buildDocx } from './docx'
import { buildHtmlFile } from './html'
import { toMarkdown, toPlainText } from './textout'
import type { ExportContext, ExportFormatId, ExportOutcome } from './formats'

/** 统一命名：姓名_岗位_模板名.ext */
export function exportFileName(ctx: ExportContext, ext: string): string {
  const name = safeFileName(ctx.data.basics.name || '未命名')
  const job = safeFileName(ctx.job?.name || '通用')
  const tpl = safeFileName(ctx.meta.name)
  return `${name}_${job}_${tpl}.${ext}`
}

/** 数据类文件名不带模板，避免同一份数据生成多份副本 */
export function dataFileName(ctx: ExportContext, ext: string): string {
  return `${safeFileName(ctx.data.basics.name || '我的简历')}.${ext}`
}

/**
 * 按格式生成文件。所有格式都从同一份结构化数据出发，
 * 需要 DOM 的（PDF/HTML/PNG）会临时渲染模板，用完即销毁。
 */
export async function runExport(format: ExportFormatId, ctx: ExportContext): Promise<ExportOutcome> {
  const theme = themeForTemplate(ctx.theme, ctx.meta)

  switch (format) {
    case 'json': {
      const blob = new Blob([JSON.stringify(ctx.data, null, 2)], { type: 'application/json' })
      return { kind: 'blob', blob, filename: dataFileName(ctx, 'json') }
    }

    case 'md': {
      const text = toMarkdown({ data: ctx.data, sectionOrder: ctx.sectionOrder, job: ctx.job })
      return {
        kind: 'blob',
        blob: new Blob([text], { type: 'text/markdown;charset=utf-8' }),
        filename: exportFileName(ctx, 'md'),
      }
    }

    case 'txt': {
      const text = toPlainText({ data: ctx.data, sectionOrder: ctx.sectionOrder, job: ctx.job })
      return {
        kind: 'blob',
        blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
        filename: exportFileName(ctx, 'txt'),
      }
    }

    case 'docx': {
      const blob = await buildDocx({
        data: ctx.data,
        theme,
        sectionOrder: ctx.sectionOrder,
        job: ctx.job,
        meta: ctx.meta,
      })
      return { kind: 'blob', blob, filename: exportFileName(ctx, 'docx') }
    }

    case 'html': {
      const blob = await buildHtmlFile({
        data: ctx.data,
        theme,
        sectionOrder: ctx.sectionOrder,
        job: ctx.job,
        meta: ctx.meta,
      })
      return { kind: 'blob', blob, filename: exportFileName(ctx, 'html') }
    }

    case 'pdf-print':
      return { kind: 'print', filename: exportFileName(ctx, 'pdf') }

    case 'pdf-file': {
      const { pages, dispose } = await renderTemplatePages({
        data: ctx.data,
        theme,
        sectionOrder: ctx.sectionOrder,
        job: ctx.job,
        templateId: ctx.templateId,
      })
      try {
        const { buildPdf } = await import('./pdf')
        const res = await buildPdf(pages, { textLayer: true })
        return {
          kind: 'blob',
          blob: res.blob,
          filename: exportFileName(ctx, 'pdf'),
          note: res.textLayer
            ? `已包含文字层（${res.linkCount} 个可点击链接）`
            : '字体子集未加载，本次为纯图片版，投递建议改用「PDF · 矢量」',
        }
      } finally {
        dispose()
      }
    }

    case 'png': {
      const { pages, dispose } = await renderTemplatePages({
        data: ctx.data,
        theme,
        sectionOrder: ctx.sectionOrder,
        job: ctx.job,
        templateId: ctx.templateId,
      })
      try {
        const { pageToCanvas } = await import('./pdf')
        const blobs: Array<{ blob: Blob; filename: string }> = []
        for (let i = 0; i < pages.length; i += 1) {
          const canvas = await pageToCanvas(pages[i], 2)
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
          if (!blob) throw new Error('图片生成失败')
          const suffix = pages.length > 1 ? `_p${i + 1}` : ''
          blobs.push({ blob, filename: exportFileName(ctx, 'png').replace(/\.png$/, `${suffix}.png`) })
        }
        // 多页时打包，避免浏览器拦截连续下载
        if (blobs.length === 1) return { kind: 'blob', blob: blobs[0].blob, filename: blobs[0].filename }
        const { zipBlobs } = await import('@/lib/zip')
        const zip = await zipBlobs(blobs.map((b) => ({ name: b.filename, blob: b.blob })))
        return {
          kind: 'blob',
          blob: zip,
          filename: exportFileName(ctx, 'zip').replace(/\.zip$/, `_PNG.zip`),
          note: `共 ${blobs.length} 页，已打包`,
        }
      } finally {
        dispose()
      }
    }

    default:
      throw new Error(`不支持的导出格式：${format}`)
  }
}

/** 批量：逐页 PNG 需要多文件，这里统一返回一组文件 */
export async function runExportMulti(format: ExportFormatId, ctx: ExportContext) {
  if (format !== 'png') {
    const one = await runExport(format, ctx)
    return one.kind === 'blob' ? [{ blob: one.blob, filename: one.filename }] : []
  }
  const { pages, dispose } = await renderTemplatePages({
    data: ctx.data,
    theme: themeForTemplate(ctx.theme, ctx.meta),
    sectionOrder: ctx.sectionOrder,
    job: ctx.job,
    templateId: ctx.templateId,
  })
  try {
    const { pageToCanvas } = await import('./pdf')
    const out: Array<{ blob: Blob; filename: string }> = []
    for (let i = 0; i < pages.length; i += 1) {
      const canvas = await pageToCanvas(pages[i], 2)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (blob) {
        out.push({ blob, filename: exportFileName(ctx, 'png').replace(/\.png$/, `_p${i + 1}.png`) })
      }
    }
    return out
  } finally {
    dispose()
  }
}
