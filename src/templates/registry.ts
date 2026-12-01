import type { ComponentType } from 'react'
import type { TemplateMeta } from '@/types/resume'
import type { TemplateProps } from './shared/ResumeDoc'

/**
 * 模板注册表：
 * - 约定「一个目录 = 一套模板」，目录内必须有 meta.json（名称 / 适用岗位 / 是否单页…）与 Template.tsx
 * - 通过 Vite 的 import.meta.glob 自动发现，新增模板只需新建目录，不用改任何业务代码
 */
const metaModules = import.meta.glob<{ default: TemplateMeta }>('./*/meta.json', { eager: true })
const componentModules = import.meta.glob<{ default: ComponentType<TemplateProps> }>('./*/Template.tsx', {
  eager: true,
})

export interface TemplateEntry {
  meta: TemplateMeta
  Component: ComponentType<TemplateProps>
}

function buildRegistry(): TemplateEntry[] {
  const entries: TemplateEntry[] = []
  for (const [path, mod] of Object.entries(metaModules)) {
    const dir = path.split('/')[1]
    const comp = componentModules[`./${dir}/Template.tsx`]
    if (!comp?.default || !mod?.default) continue
    entries.push({ meta: mod.default, Component: comp.default })
  }
  return entries.sort((a, b) => (a.meta.order ?? 99) - (b.meta.order ?? 99))
}

export const TEMPLATES: TemplateEntry[] = buildRegistry()

export const TEMPLATE_MAP: Record<string, TemplateEntry> = Object.fromEntries(
  TEMPLATES.map((t) => [t.meta.id, t]),
)

export function getTemplate(id: string): TemplateEntry {
  return TEMPLATE_MAP[id] ?? TEMPLATES[0]
}
