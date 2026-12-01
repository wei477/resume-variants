import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { getTemplate } from '@/templates/registry'
import type { JobVersion, ResumeData, SectionKey, ThemeConfig } from '@/types/resume'

export interface RenderOptions {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  templateId: string
}

const nextFrame = () =>
  new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

/** 把模板渲染到一个离屏容器，返回渲染出的每一页 DOM（用于打印或栅格化） */
export async function renderTemplatePages(opts: RenderOptions): Promise<{ pages: HTMLElement[]; dispose: () => void }> {
  const host = document.createElement('div')
  host.setAttribute('data-export-stage', '')
  host.style.cssText = 'position:fixed;left:-20000px;top:0;width:210mm;background:#fff;z-index:-1;'
  document.body.appendChild(host)

  const root = createRoot(host)
  const { Component, meta } = getTemplate(opts.templateId)

  flushSync(() => {
    root.render(
      <Component
        data={opts.data}
        theme={opts.theme}
        sectionOrder={opts.sectionOrder}
        job={opts.job ?? null}
        meta={meta}
      />,
    )
  })

  await nextFrame()
  await nextFrame()

  // 等待头像等图片解码完成，避免导出缺图
  const imgs = Array.from(host.querySelectorAll('img'))
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) resolve()
          else {
            img.onload = () => resolve()
            img.onerror = () => resolve()
          }
        }),
    ),
  )

  const pages = Array.from(host.querySelectorAll<HTMLElement>('.rs-pages > .rs-page'))

  const dispose = () => {
    root.unmount()
    host.remove()
  }
  return { pages, dispose }
}

/** 收集当前文档的全部 CSS（同源样式表逐条读取，避免 iframe 异步加载） */
export function collectCss(): string {
  let css = ''
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      css += Array.from(sheet.cssRules)
        .map((r) => r.cssText)
        .join('\n')
    } catch {
      /* 跨域样式表跳过 */
    }
  }
  return css
}
