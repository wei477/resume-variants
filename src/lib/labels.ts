import type { ResumeData, SectionKey } from '@/types/resume'

export type Lang = 'zh' | 'en'

/**
 * 简历正文的语言（不影响界面语言）。
 * 英文版只替换模块标题与日期里的「至今」，正文内容由用户自己写。
 */
export const SECTION_LABELS: Record<Lang, Record<SectionKey, string>> = {
  zh: {
    summary: '个人简介',
    education: '教育经历',
    experience: '实习 / 工作经历',
    projects: '项目经历',
    skills: '专业技能',
    awards: '荣誉奖项',
    certificates: '证书资质',
  },
  en: {
    summary: 'Summary',
    education: 'Education',
    experience: 'Experience',
    projects: 'Projects',
    skills: 'Skills',
    awards: 'Awards',
    certificates: 'Certificates',
  },
}

export function sectionLabel(key: SectionKey, lang: Lang = 'zh'): string {
  return SECTION_LABELS[lang]?.[key] ?? key
}

/** 侧栏用的短标题（英文版比主标题更短） */
export const ASIDE_LABELS: Record<Lang, Record<string, string>> = {
  zh: { skills: '专业技能', certificates: '证书', awards: '荣誉', summary: '概述' },
  en: { skills: 'Skills', certificates: 'Certificates', awards: 'Awards', summary: 'Profile' },
}

export const langOf = (data: ResumeData): Lang => (data.meta?.language === 'en' ? 'en' : 'zh')

/** 时间区间里的「至今」在英文版要写成 Present */
const PRESENT_WORDS = /^(至今|现在|目前|今)$/

export function normalizeEnd(end: string, lang: Lang): string {
  const v = (end || '').trim()
  if (lang === 'en' && PRESENT_WORDS.test(v)) return 'Present'
  return v
}
