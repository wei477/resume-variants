import type { TemplateMeta, ThemeConfig } from '@/types/resume'

/**
 * 模板自带设计主色。用户手动改过主色后，所有模板统一使用用户的选择；
 * 否则每套模板用回自己的设计色 —— 否则八套模板排出来会是一个颜色。
 */
export function themeForTemplate(theme: ThemeConfig, meta: Pick<TemplateMeta, 'accent'>): ThemeConfig {
  if (theme.accentCustom) return theme
  return { ...theme, accent: meta.accent }
}
