/**
 * 数据模型（单一数据源）
 * 与开发方案 v1 第 3 节保持一致：所有内容只维护一份结构，模板只负责排版。
 * 为支持编辑体验，每条记录带一个稳定的 id（不参与渲染，也不影响导出）。
 */

export type SectionKey =
  | 'summary'
  | 'education'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'awards'
  | 'certificates'

export interface LinkItem {
  id: string
  label: string
  url: string
}

/** 每条 bullet 建议带 tags（如「后端」「数据分析」），岗位定制时按标签筛选和排序 */
export interface Bullet {
  id: string
  text: string
  tags: string[]
}

export interface Basics {
  name: string
  title: string
  phone: string
  email: string
  city: string
  links: LinkItem[]
  /** DataURL 或外链；留空则不显示 */
  avatar: string
}

export interface EducationItem {
  id: string
  school: string
  degree: string
  major: string
  start: string
  end: string
  highlights: string[]
}

export interface ExperienceItem {
  id: string
  company: string
  role: string
  location: string
  start: string
  end: string
  bullets: Bullet[]
}

export interface ProjectItem {
  id: string
  name: string
  role: string
  stack: string[]
  start: string
  end: string
  bullets: Bullet[]
  link: string
}

export interface SkillGroup {
  id: string
  group: string
  items: string[]
}

export interface AwardItem {
  id: string
  title: string
  issuer: string
  date: string
}

export interface CertificateItem {
  id: string
  name: string
  issuer: string
  date: string
}

export interface ResumeMeta {
  language: 'zh' | 'en'
  tags: string[]
}

export interface ResumeData {
  basics: Basics
  summary: string
  education: EducationItem[]
  experience: ExperienceItem[]
  projects: ProjectItem[]
  skills: SkillGroup[]
  awards: AwardItem[]
  certificates: CertificateItem[]
  meta: ResumeMeta
}

/** 岗位版本：粘贴 JD 后生成的针对性版本，参与批量生成的「岗位版本列表」 */
export interface JobVersion {
  id: string
  /** 版本名，用于文件名与展示，如「字节-后端开发」 */
  name: string
  jd: string
  keywords: string[]
  /** 命中的标签 / 技能 */
  matched: string[]
  /** JD 中出现但简历未覆盖的关键词 */
  missing: string[]
  /** 关键词覆盖率（0–1）。只呈现可核查的比例，不制造「匹配度打分」 */
  coverage: number
  /** 是否在批量生成中启用 */
  enabled: boolean
  createdAt: number
}

export type TemplateLayout = 'single' | 'aside-right' | 'aside-left' | 'banner'

export type HeaderStyle = 'left' | 'center' | 'band' | 'aside' | 'serif'

export interface TemplateMeta {
  id: string
  name: string
  /** 风格类型，对应开发方案第 4 节的模板类型表 */
  style: string
  /** 模板库中的分组名 */
  group?: string
  /** 适用岗位 / 场景 */
  fit: string
  description: string
  /** 是否单页 */
  singlePage: boolean
  layout: TemplateLayout
  /** 该模板会把哪些模块放进侧栏（其余按用户排序在主栏渲染） */
  asideSections: SectionKey[]
  /** 该模板把哪些模块提到最前（如校招模板把教育提前） */
  priority: SectionKey[]
  /** 页眉样式 */
  header: HeaderStyle
  /** 默认主色，可在主题面板覆盖 */
  accent: string
  /** 是否支持头像 */
  supportsAvatar: boolean
  /** 侧栏宽度（mm），layout 为 aside / banner 时生效 */
  asideWidth?: number
  /** 排序权重（meta.json 中声明，越小越靠前） */
  order?: number
  /** 预览图（可留空，界面用实时渲染缩略图代替） */
  preview?: string
}

export interface ThemeConfig {
  accent: string
  /** 正文字号（pt） */
  fontSize: number
  /** 行距倍数 */
  lineHeight: number
  /** 页边距（mm） */
  margin: number
  /** 模块间距（pt） */
  sectionGap: number
  /** 字体族：auto 表示跟随模板 */
  fontFamily: 'auto' | 'sans' | 'serif'
  /** 单页压缩开关 */
  compact: boolean
  /** 压缩系数（由「压到一页」计算得出） */
  fitScale: number
  /** 用户是否手动改过主色：改过之后切换模板不再覆盖 */
  accentCustom: boolean
}
