import type {
  EducationItem,
  ExperienceItem,
  JobVersion,
  ProjectItem,
  ResumeData,
  SectionKey,
  SkillGroup,
  TemplateMeta,
} from '@/types/resume'
import { sectionLabel, type Lang } from '@/lib/labels'
import { rankBullets } from '@/lib/jd'

export type Block =
  | { kind: 'title'; id: string; section: SectionKey; cont: boolean }
  | { kind: 'summary'; id: string; section: 'summary' }
  | { kind: 'edu'; id: string; item: EducationItem; section: 'education' }
  | { kind: 'exp'; id: string; item: ExperienceItem; section: 'experience' }
  | { kind: 'prj'; id: string; item: ProjectItem; section: 'projects' }
  | { kind: 'skills'; id: string; section: 'skills' }
  | { kind: 'awards'; id: string; section: 'awards' }
  | { kind: 'certs'; id: string; section: 'certificates' }

export function sectionHasContent(data: ResumeData, key: SectionKey): boolean {
  switch (key) {
    case 'summary':
      return !!data.summary.trim()
    case 'education':
      return data.education.some((e) => e.school || e.degree || e.major || e.highlights.length)
    case 'experience':
      return data.experience.some((e) => e.company || e.role || e.bullets.some((b) => b.text))
    case 'projects':
      return data.projects.some((p) => p.name || p.role || p.stack.length || p.bullets.some((b) => b.text))
    case 'skills':
      return data.skills.some((s) => s.group || s.items.length)
    case 'awards':
      return data.awards.some((a) => a.title)
    case 'certificates':
      return data.certificates.some((c) => c.name)
    default:
      return false
  }
}

/**
 * 生效的模块顺序：模板 priority 模块优先，其余按用户拖拽顺序。
 * 与布局无关，线性格式（Word / Markdown / TXT）也复用它，保证「换了模板顺序也对」。
 */
export function orderedSections(data: ResumeData, meta: TemplateMeta, order: SectionKey[]): SectionKey[] {
  const priority = meta.priority ?? []
  const ordered = [
    ...priority.filter((k) => order.includes(k) || sectionHasContent(data, k)),
    ...order.filter((k) => !priority.includes(k)),
  ].filter((k, i, arr) => arr.indexOf(k) === i)
  return ordered.filter((k) => sectionHasContent(data, k))
}

/**
 * 决定渲染顺序并拆成主栏 / 侧栏。
 */
export function resolveSections(
  data: ResumeData,
  meta: TemplateMeta,
  order: SectionKey[],
): { main: SectionKey[]; aside: SectionKey[] } {
  const asideKeys = meta.layout === 'single' ? [] : (meta.asideSections ?? [])
  const visible = orderedSections(data, meta, order)
  return {
    main: visible.filter((k) => !asideKeys.includes(k)),
    aside: visible.filter((k) => asideKeys.includes(k)),
  }
}

/** 全部可见模块（不分主栏/侧栏），供 Word / Markdown / 纯文本等线性格式使用 */
export function allVisibleSections(data: ResumeData, order: SectionKey[]): SectionKey[] {
  const priority = order.filter((k) => sectionHasContent(data, k))
  return priority
}

export function buildBlocks(data: ResumeData, keys: SectionKey[], job?: JobVersion | null): Block[] {
  const blocks: Block[] = []
  const pushTitle = (section: SectionKey) =>
    blocks.push({ kind: 'title', id: `t:${section}`, section, cont: false })

  for (const key of keys) {
    switch (key) {
      case 'summary':
        pushTitle('summary')
        blocks.push({ kind: 'summary', id: 'summary', section: 'summary' })
        break
      case 'education':
        pushTitle('education')
        data.education.forEach((item, i) => {
          if (!item.school && !item.degree && !item.major && !item.highlights.length) return
          blocks.push({ kind: 'edu', id: `edu:${item.id || i}`, item, section: 'education' })
        })
        break
      case 'experience':
        pushTitle('experience')
        data.experience.forEach((item, i) => {
          if (!item.company && !item.role && !item.bullets.some((b) => b.text)) return
          blocks.push({
            kind: 'exp',
            id: `exp:${item.id || i}`,
            item: { ...item, bullets: rankBullets(item.bullets.filter((b) => b.text.trim()), job) },
            section: 'experience',
          })
        })
        break
      case 'projects':
        pushTitle('projects')
        data.projects.forEach((item, i) => {
          if (!item.name && !item.role && !item.stack.length && !item.bullets.some((b) => b.text)) return
          blocks.push({
            kind: 'prj',
            id: `prj:${item.id || i}`,
            item: { ...item, bullets: rankBullets(item.bullets.filter((b) => b.text.trim()), job) },
            section: 'projects',
          })
        })
        break
      case 'skills':
        if (!data.skills.length) break
        pushTitle('skills')
        blocks.push({ kind: 'skills', id: 'skills', section: 'skills' })
        break
      case 'awards':
        if (!data.awards.some((a) => a.title)) break
        pushTitle('awards')
        blocks.push({ kind: 'awards', id: 'awards', section: 'awards' })
        break
      case 'certificates':
        if (!data.certificates.some((c) => c.name)) break
        pushTitle('certificates')
        blocks.push({ kind: 'certs', id: 'certs', section: 'certificates' })
        break
    }
  }
  return blocks
}

/** 侧栏用到的技能分组（按岗位相关度排序） */
export function sortSkillsByJob(skills: SkillGroup[], job?: JobVersion | null): SkillGroup[] {
  if (!job || !job.keywords.length) return skills
  const score = (s: SkillGroup) =>
    s.items.filter((it) => job.keywords.some((k) => it.toLowerCase().includes(k.toLowerCase()))).length
  return skills
    .map((s, i) => ({ s, i, v: score(s) }))
    .sort((a, b) => b.v - a.v || a.i - b.i)
    .map((x) => x.s)
}

export const sectionTitle = (key: SectionKey, lang: Lang = 'zh') => sectionLabel(key, lang)
