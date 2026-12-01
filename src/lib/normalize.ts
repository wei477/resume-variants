import type {
  AwardItem,
  Bullet,
  CertificateItem,
  EducationItem,
  ExperienceItem,
  LinkItem,
  ProjectItem,
  ResumeData,
  SkillGroup,
} from '@/types/resume'
import { emptyResume } from './sampleData'
import { uid } from './utils'

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const strArr = (v: unknown): string[] =>
  arr(v)
    .map((x) => (typeof x === 'string' ? x : typeof x === 'object' && x ? str((x as { text?: string }).text) : ''))
    .map((s) => s.trim())
    .filter(Boolean)

function normBullet(v: unknown): Bullet | null {
  if (typeof v === 'string') {
    return v.trim() ? { id: uid('b'), text: v.trim(), tags: [] } : null
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    const text = str(o.text ?? o.content ?? o.desc).trim()
    if (!text) return null
    return { id: uid('b'), text, tags: strArr(o.tags) }
  }
  return null
}

/**
 * 把外部 JSON（可能是开发方案第 3 节的原始模型：bullets 为字符串数组、
 * 没有 id 字段）统一成应用内部结构。任何字段缺失都按空处理，不抛错。
 */
export function normalizeResume(input: unknown): ResumeData {
  const base = emptyResume()
  if (!input || typeof input !== 'object') return base
  const o = input as Record<string, unknown>
  const basicsRaw = (o.basics ?? {}) as Record<string, unknown>

  const data: ResumeData = {
    basics: {
      name: str(basicsRaw.name),
      title: str(basicsRaw.title),
      phone: str(basicsRaw.phone),
      email: str(basicsRaw.email),
      city: str(basicsRaw.city),
      avatar: str(basicsRaw.avatar),
      links: arr(basicsRaw.links)
        .map((l): LinkItem | null => {
          if (typeof l === 'string') return l.trim() ? { id: uid('lnk'), label: '', url: l.trim() } : null
          if (l && typeof l === 'object') {
            const lo = l as Record<string, unknown>
            const url = str(lo.url ?? lo.href ?? lo.link)
            const label = str(lo.label ?? lo.name)
            return url || label ? { id: uid('lnk'), label, url } : null
          }
          return null
        })
        .filter((x): x is LinkItem => !!x),
    },
    summary: str(o.summary),
    education: arr(o.education)
      .map((e): EducationItem | null => {
        if (!e || typeof e !== 'object') return null
        const eo = e as Record<string, unknown>
        return {
          id: uid('edu'),
          school: str(eo.school),
          degree: str(eo.degree),
          major: str(eo.major),
          start: str(eo.start ?? eo.from),
          end: str(eo.end ?? eo.to),
          highlights: strArr(eo.highlights),
        }
      })
      .filter((x): x is EducationItem => !!x),
    experience: arr(o.experience ?? o.work)
      .map((e): ExperienceItem | null => {
        if (!e || typeof e !== 'object') return null
        const eo = e as Record<string, unknown>
        return {
          id: uid('exp'),
          company: str(eo.company),
          role: str(eo.role ?? eo.title),
          location: str(eo.location ?? eo.city),
          start: str(eo.start ?? eo.from),
          end: str(eo.end ?? eo.to),
          bullets: arr(eo.bullets ?? eo.highlights)
            .map(normBullet)
            .filter((x): x is Bullet => !!x),
        }
      })
      .filter((x): x is ExperienceItem => !!x),
    projects: arr(o.projects)
      .map((p): ProjectItem | null => {
        if (!p || typeof p !== 'object') return null
        const po = p as Record<string, unknown>
        return {
          id: uid('prj'),
          name: str(po.name ?? po.title),
          role: str(po.role),
          stack: strArr(po.stack ?? po.tech),
          start: str(po.start ?? po.from),
          end: str(po.end ?? po.to),
          link: str(po.link ?? po.url),
          bullets: arr(po.bullets ?? po.highlights)
            .map(normBullet)
            .filter((x): x is Bullet => !!x),
        }
      })
      .filter((x): x is ProjectItem => !!x),
    skills: arr(o.skills)
      .map((s): SkillGroup | null => {
        if (!s || typeof s !== 'object') return null
        const so = s as Record<string, unknown>
        const items = strArr(so.items ?? so.list)
        const group = str(so.group ?? so.name)
        return items.length || group ? { id: uid('sk'), group, items } : null
      })
      .filter((x): x is SkillGroup => !!x),
    awards: arr(o.awards)
      .map((a): AwardItem | null => {
        if (typeof a === 'string') return a.trim() ? { id: uid('aw'), title: a.trim(), issuer: '', date: '' } : null
        if (a && typeof a === 'object') {
          const ao = a as Record<string, unknown>
          return {
            id: uid('aw'),
            title: str(ao.title ?? ao.name),
            issuer: str(ao.issuer ?? ao.org),
            date: str(ao.date ?? ao.time),
          }
        }
        return null
      })
      .filter((x): x is AwardItem => !!x),
    certificates: arr(o.certificates)
      .map((c): CertificateItem | null => {
        if (typeof c === 'string') return c.trim() ? { id: uid('cer'), name: c.trim(), issuer: '', date: '' } : null
        if (c && typeof c === 'object') {
          const co = c as Record<string, unknown>
          return {
            id: uid('cer'),
            name: str(co.name ?? co.title),
            issuer: str(co.issuer ?? co.org),
            date: str(co.date ?? co.time),
          }
        }
        return null
      })
      .filter((x): x is CertificateItem => !!x),
    meta: {
      language: ((o.meta as Record<string, unknown> | undefined)?.language === 'en' ? 'en' : 'zh') as 'zh' | 'en',
      tags: strArr((o.meta as Record<string, unknown> | undefined)?.tags),
    },
  }

  // 兜底：如果传入的是完整内部结构（已带 id），保留 id 以维持拖拽排序稳定
  if (Array.isArray(o.education)) {
    o.education.forEach((e, i) => {
      const id = (e as Record<string, unknown> | null)?.id
      if (typeof id === 'string' && data.education[i]) data.education[i].id = id
    })
  }
  if (Array.isArray(o.experience)) {
    o.experience.forEach((e, i) => {
      const id = (e as Record<string, unknown> | null)?.id
      if (typeof id === 'string' && data.experience[i]) data.experience[i].id = id
    })
  }
  if (Array.isArray(o.projects)) {
    o.projects.forEach((e, i) => {
      const id = (e as Record<string, unknown> | null)?.id
      if (typeof id === 'string' && data.projects[i]) data.projects[i].id = id
    })
  }

  return data
}
