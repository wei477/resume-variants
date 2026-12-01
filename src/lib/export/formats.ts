import type { JobVersion, ResumeData, SectionKey, TemplateMeta, ThemeConfig } from '@/types/resume'
import type { DocxOptions } from './options'

export type ExportFormatId =
  | 'pdf-print'
  | 'pdf-file'
  | 'docx'
  | 'html'
  | 'md'
  | 'txt'
  | 'png'
  | 'json'

export type ExportCategory = 'document' | 'text' | 'image' | 'data'

export interface FormatSpec {
  id: ExportFormatId
  name: string
  short: string
  ext: string
  category: ExportCategory
  /** 一句话定位 */
  tagline: string
  /** 导出后保留的内容与排版 */
  keeps: string[]
  /** 取舍与限制 */
  limits: string[]
  /** 是否支持批量打包 */
  batch: boolean
  recommended?: boolean
}

/**
 * 导出格式清单（导出中心与文档共用同一份定义）。
 * 每条都写明「保留什么」和「放弃什么」，避免用户拿到文件才发现排版没了。
 */
export const FORMATS: FormatSpec[] = [
  {
    id: 'pdf-print',
    name: 'PDF · 矢量（系统打印）',
    short: 'PDF 矢量',
    ext: 'pdf',
    category: 'document',
    tagline: '文字可选中、链接可点，最稳妥的投递版本',
    keeps: ['完整版式与配色', '文字可选中、可被招聘系统解析', '邮箱与链接可点击', '字体由浏览器嵌入'],
    limits: ['需要在打印对话框里选择「另存为 PDF」', 'Safari 需勾选「打印背景图形」，否则色块会丢', '批量请用「PDF · 直接下载」或批量页'],
    batch: false,
    recommended: true,
  },
  {
    id: 'pdf-file',
    name: 'PDF · 直接下载',
    short: 'PDF 下载',
    ext: 'pdf',
    category: 'document',
    tagline: '一键下载，不弹打印窗口；内置不可见文字层',
    keeps: ['完整版式与配色', '不可见文字层（可检索、可复制）', '链接热区可点击'],
    limits: ['页面主体是图片，文字不可直接选中', '单页约 250–500KB，比矢量版大'],
    batch: true,
  },
  {
    id: 'docx',
    name: 'Word 文档',
    short: 'Word',
    ext: 'docx',
    category: 'document',
    tagline: '可继续编辑，适合要走内部流程或需要改字的场合',
    keeps: [
      '全部文字与模块层级',
      '条目结构、要点、超链接',
      'A4 页边距、主题色、右对齐日期',
      '侧栏模板的双栏与底色（无边框表格实现）',
      '头像、横幅页眉的主色块',
    ],
    limits: [
      '渐变无法用 docx 表达，按主色实色近似',
      '分页由 Word 决定；已保证标题不孤立、单条要点不被拆到两页',
      '侧栏版式对部分 ATS 解析不友好，可在下方切成单栏',
    ],
    batch: true,
  },
  {
    id: 'html',
    name: 'HTML 单文件',
    short: 'HTML',
    ext: 'html',
    category: 'document',
    tagline: '与 PDF 完全一致的排版，双击就能看',
    keeps: ['与 PDF 相同的版式、配色、字体栈', '链接可点击', '可直接打印成 PDF'],
    limits: ['不含字体文件，依赖阅读设备的系统字体', '单文件约 100–200KB'],
    batch: true,
  },
  {
    id: 'png',
    name: 'PNG 图片',
    short: 'PNG',
    ext: 'png',
    category: 'image',
    tagline: '每页一张图，适合发微信或贴在作品集里',
    keeps: ['完整版式（像素级一致）', '2 倍分辨率，A4 打印仍清晰'],
    limits: ['文字不可检索、不可选中', '一页一个文件'],
    batch: true,
  },
  {
    id: 'md',
    name: 'Markdown',
    short: 'Markdown',
    ext: 'md',
    category: 'text',
    tagline: '放进 Git、笔记软件里做版本管理和二次编辑',
    keeps: ['全部文字内容与顺序', '标题层级、要点列表、链接'],
    limits: ['没有颜色、分栏、字号', '头像与色块不保留'],
    batch: true,
  },
  {
    id: 'txt',
    name: '纯文本',
    short: 'TXT',
    ext: 'txt',
    category: 'text',
    tagline: '粘贴到招聘网站表单时最不容易出错',
    keeps: ['全部文字内容与顺序', '用【】标记模块，便于阅读'],
    limits: ['没有任何排版', '链接仅保留为文本'],
    batch: true,
  },
  {
    id: 'json',
    name: 'JSON 数据',
    short: 'JSON',
    ext: 'json',
    category: 'data',
    tagline: '结构化数据备份，可原样导回',
    keeps: ['完整数据模型（含标签、头像）', '可再次导入，跨设备迁移'],
    limits: ['不是可投递的简历文件'],
    batch: false,
  },
]

export const FORMAT_MAP: Record<ExportFormatId, FormatSpec> = Object.fromEntries(
  FORMATS.map((f) => [f.id, f]),
) as Record<ExportFormatId, FormatSpec>

export interface ExportContext {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  meta: TemplateMeta
  templateId: string
  /** 仅 Word 使用：版式 / 头像 / 页眉色块 */
  docxOptions?: Partial<DocxOptions>
}

export type ExportOutcome =
  | { kind: 'blob'; blob: Blob; filename: string; note?: string }
  | { kind: 'print'; filename: string }
