import type { SectionKey } from '@/types/resume'

/** 中文模块名：界面（表单、导航）用这一份；简历正文按 meta.language 走 labels.ts */
export const SECTION_LABELS: Record<SectionKey, string> = {
  summary: '个人简介',
  education: '教育经历',
  experience: '实习 / 工作经历',
  projects: '项目经历',
  skills: '专业技能',
  awards: '荣誉奖项',
  certificates: '证书资质',
}
