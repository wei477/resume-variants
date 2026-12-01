import type { ExternalHyperlink as DocxHyperlink, TextRun as DocxTextRun } from 'docx'
import type { JobVersion, ResumeData, SectionKey, TemplateMeta, ThemeConfig } from '@/types/resume'
import { sectionLabel, langOf } from '@/lib/labels'
import { dateRange } from '@/lib/utils'
import { allVisibleSections, sortSkillsByJob } from '@/templates/shared/blocks'
import { rankBullets } from '@/lib/jd'

export interface DocxBuildOptions {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  meta: TemplateMeta
}

/** 毫米 → twip（1mm ≈ 56.6929 twip） */
const mm2tw = (mm: number) => Math.round(mm * 56.6929)
/** pt → half-point（Word 的字号单位） */
const pt2hp = (pt: number) => Math.round(pt * 2)
const hex = (color: string) => color.replace('#', '').toUpperCase()

const A4 = { width: 11906, height: 16838 }

/**
 * 生成 Word 文档。
 *
 * 排版约定（与导出中心里的说明一致）：
 * - A4 页面，页边距沿用当前主题；
 * - 标题层级用真实的段落样式 + 下边框，便于在 Word 里继续编辑、生成目录；
 * - 双栏模板在 Word 中重排为单栏（Word 的流式排版无法保证侧栏与主栏等高，
 *   强做双栏会在跨页时错位），视觉版式请使用 PDF；
 * - 要点用悬挂缩进的圆点，日期用右对齐制表位，链接保留为可点击超链接。
 */
export async function buildDocx(opts: DocxBuildOptions): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle, TabStopType, ExternalHyperlink } =
    await import('docx')

  const { data, theme, sectionOrder, job, meta } = opts
  const margin = mm2tw(theme.margin)
  const contentWidth = A4.width - margin * 2
  const accent = hex(theme.accent)
  const baseHalf = pt2hp(theme.fontSize)
  const serif = theme.fontFamily === 'serif' || meta.id === 'academic'
  const eastAsia = serif ? '宋体' : '微软雅黑'
  const latin = serif ? 'Times New Roman' : 'Segoe UI'

  const run = (text: string, o: { bold?: boolean; size?: number; color?: string; italics?: boolean } = {}) =>
    new TextRun({
      text,
      bold: o.bold,
      italics: o.italics,
      size: o.size ?? baseHalf,
      color: o.color ?? '1F2937',
      font: { ascii: latin, eastAsia, hAnsi: latin },
    })

  const children: InstanceType<typeof Paragraph>[] = []

  /* ---------- 抬头 ---------- */
  children.push(
    new Paragraph({
      spacing: { after: 40 },
      children: [run(data.basics.name || '你的姓名', { bold: true, size: pt2hp(theme.fontSize * 2.05) })],
    }),
  )
  if (data.basics.title) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [run(data.basics.title, { color: accent, size: pt2hp(theme.fontSize * 1.12) })],
      }),
    )
  }

  const contacts = [data.basics.phone, data.basics.email, data.basics.city].filter(Boolean)
  const contactRuns: Array<DocxTextRun | DocxHyperlink> = contacts.map((c) => run(c, { color: '6B7280' }))
  data.basics.links
    .filter((l) => l.url || l.label)
    .forEach((l) => {
      const url = /^https?:\/\//i.test(l.url) ? l.url : `https://${l.url}`
      contactRuns.push(run('  ·  ', { color: '9CA3AF' }))
      contactRuns.push(
        new ExternalHyperlink({
          link: url,
          children: [
            new TextRun({
              text: l.label ? `${l.label}：${l.url || l.label}` : l.url || l.label,
              color: '4B5563',
              underline: {},
              size: baseHalf,
              font: { ascii: latin, eastAsia, hAnsi: latin },
            }),
          ],
        }),
      )
    })
  children.push(
    new Paragraph({
      spacing: { after: 160 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: accent, space: 6 } },
      children: contactRuns.length ? contactRuns : [run('', { color: '9CA3AF' })],
    }),
  )

  /* ---------- 模块 ---------- */
  const main = allVisibleSections(data, sectionOrder)

  const lang = langOf(data)
  const sectionTitle = (key: SectionKey) =>
    new Paragraph({
      spacing: { before: 260, after: 90 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DDE3EC', space: 4 } },
      children: [run(sectionLabel(key, lang), { bold: true, size: pt2hp(theme.fontSize * 1.05), color: accent })],
    })

  const entryHead = (org: string, sub: string, date: string) =>
    new Paragraph({
      spacing: { before: 90, after: 30 },
      tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
      children: [
        run(org, { bold: true }),
        ...(sub ? [run('  ·  ' + sub, { color: '6B7280' })] : []),
        ...(date ? [run('\t' + date, { color: '6B7280', size: pt2hp(theme.fontSize * 0.9) })] : []),
      ],
    })

  const bullet = (text: string) =>
    new Paragraph({
      spacing: { after: 40 },
      indent: { left: 300, hanging: 160 },
      children: [run('•  ' + text, { color: '374151' })],
    })

  for (const key of main) {
    switch (key) {
      case 'summary': {
        if (!data.summary.trim()) break
        children.push(sectionTitle('summary'))
        children.push(new Paragraph({ spacing: { after: 80 }, children: [run(data.summary)] }))
        break
      }
      case 'education': {
        if (!data.education.length) break
        children.push(sectionTitle('education'))
        for (const e of data.education) {
          children.push(entryHead(e.school, [e.degree, e.major].filter(Boolean).join(' · '), dateRange(e.start, e.end, lang)))
          e.highlights.filter(Boolean).forEach((h) => children.push(bullet(h)))
        }
        break
      }
      case 'experience': {
        if (!data.experience.length) break
        children.push(sectionTitle('experience'))
        for (const e of data.experience) {
          children.push(entryHead(e.company, [e.role, e.location].filter(Boolean).join(' · '), dateRange(e.start, e.end, lang)))
          rankBullets(e.bullets.filter((b) => b.text.trim()), job).forEach((b) => children.push(bullet(b.text)))
        }
        break
      }
      case 'projects': {
        if (!data.projects.length) break
        children.push(sectionTitle('projects'))
        for (const p of data.projects) {
          children.push(entryHead(p.name, p.role, dateRange(p.start, p.end, lang)))
          if (p.stack.length) {
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [run(p.stack.join(' / '), { color: '6B7280', size: pt2hp(theme.fontSize * 0.9) })],
              }),
            )
          }
          rankBullets(p.bullets.filter((b) => b.text.trim()), job).forEach((b) => children.push(bullet(b.text)))
          if (p.link) {
            const url = /^https?:\/\//i.test(p.link) ? p.link : `https://${p.link}`
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  new ExternalHyperlink({
                    link: url,
                    children: [
                      new TextRun({
                        text: p.link,
                        color: '4B5563',
                        underline: {},
                        size: pt2hp(theme.fontSize * 0.88),
                        font: { ascii: latin, eastAsia, hAnsi: latin },
                      }),
                    ],
                  }),
                ],
              }),
            )
          }
        }
        break
      }
      case 'skills': {
        const skills = sortSkillsByJob(data.skills.filter((s) => s.group || s.items.length), job)
        if (!skills.length) break
        children.push(sectionTitle('skills'))
        for (const s of skills) {
          children.push(
            new Paragraph({
              spacing: { after: 50 },
              indent: { left: 0 },
              children: [run(`${s.group}：`, { bold: true }), run(s.items.join('、'))],
            }),
          )
        }
        break
      }
      case 'awards': {
        const rows = data.awards.filter((a) => a.title)
        if (!rows.length) break
        children.push(sectionTitle('awards'))
        for (const a of rows) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
              children: [run(a.title), run('\t' + [a.issuer, a.date].filter(Boolean).join(' · '), { color: '6B7280' })],
            }),
          )
        }
        break
      }
      case 'certificates': {
        const rows = data.certificates.filter((c) => c.name)
        if (!rows.length) break
        children.push(sectionTitle('certificates'))
        for (const c of rows) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
              children: [run(c.name), run('\t' + [c.issuer, c.date].filter(Boolean).join(' · '), { color: '6B7280' })],
            }),
          )
        }
        break
      }
    }
  }

  children.push(
    new Paragraph({
      spacing: { before: 300 },
      alignment: AlignmentType.CENTER,
      children: [
        run(`由「简历分身」生成 · ${new Date().toLocaleDateString('zh-CN')} · 可在 Word 中继续编辑`, {
          color: 'B6BCC6',
          size: pt2hp(8),
        }),
      ],
    }),
  )

  const doc = new Document({
    creator: '简历分身 Resume Variants',
    title: `${data.basics.name || '简历'} - ${meta.name}`,
    description: '由简历分身导出的可编辑 Word 版本',
    sections: [
      {
        properties: {
          page: {
            size: { width: A4.width, height: A4.height },
            margin: { top: margin, right: margin, bottom: margin, left: margin },
          },
        },
        children,
      },
    ],
  })

  return Packer.toBlob(doc)
}
