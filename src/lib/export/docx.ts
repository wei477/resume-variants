import type {
  ExternalHyperlink as DocxHyperlink,
  Paragraph as DocxParagraph,
  Table as DocxTable,
  TextRun as DocxTextRun,
} from 'docx'
import type { JobVersion, ResumeData, SectionKey, TemplateMeta, ThemeConfig } from '@/types/resume'
import { sectionLabel, langOf } from '@/lib/labels'
import { dateRange } from '@/lib/utils'
import { orderedSections, resolveSections, sortSkillsByJob } from '@/templates/shared/blocks'
import { rankBullets } from '@/lib/jd'
import { DEFAULT_DOCX_OPTIONS, type DocxOptions } from './options'

export interface DocxBuildOptions {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  meta: TemplateMeta
  /** 排版选项；不传则用默认值（保留侧栏 / 嵌头像 / 保留色块） */
  options?: Partial<DocxOptions>
}

/** 毫米 → twip（1mm ≈ 56.6929 twip） */
const mm2tw = (mm: number) => Math.round(mm * 56.6929)
/** pt → half-point（Word 的字号单位） */
const pt2hp = (pt: number) => Math.max(2, Math.round(pt * 2))
/** pt → twip（段距单位，1pt = 20twip） */
const pt2tw = (pt: number) => Math.round(pt * 20)
const hex = (color: string) => color.replace('#', '').toUpperCase()
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** 把主色按 whiteRatio 的比例混进白色（0.92 = 只留 8% 主色），得到侧栏底色 */
function tint(color: string, whiteRatio: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim())
  if (!m) return 'F3F4F6'
  const n = parseInt(m[1], 16)
  const mix = (c: number) => Math.round(c + (255 - c) * whiteRatio)
  return [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)]
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

const A4 = { width: 11906, height: 16838 }

interface AvatarImage {
  type: 'png' | 'jpg' | 'gif' | 'bmp'
  data: string
  /** 高 / 宽，用于等比缩放 */
  ratio: number
}

/**
 * 把头像转成 docx 能吃的形式。表单里存的是 data URL（FileReader 结果），
 * 遇到 blob: 之类的地址再兜底 fetch 一次；失败就当作没有头像，绝不阻断导出。
 */
async function resolveAvatar(url: string): Promise<AvatarImage | null> {
  if (!url) return null
  let dataUrl = url
  if (!/^data:/i.test(url)) {
    try {
      const res = await fetch(url)
      const blob = await res.blob()
      dataUrl = await new Promise<string>((resolve, reject) => {
        const fr = new FileReader()
        fr.onload = () => resolve(String(fr.result ?? ''))
        fr.onerror = () => reject(fr.error)
        fr.readAsDataURL(blob)
      })
    } catch {
      return null
    }
  }
  const m = /^data:image\/(png|jpe?g|gif|bmp)/i.exec(dataUrl)
  if (!m) return null
  const raw = m[1].toLowerCase()
  const type = (raw === 'jpeg' || raw === 'jpg' ? 'jpg' : raw) as AvatarImage['type']
  const ratio = await new Promise<number>((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1)
    img.onerror = () => resolve(1)
    img.src = dataUrl
  })
  return { type, data: dataUrl, ratio: clamp(ratio, 0.6, 1.6) }
}

type Box = DocxParagraph | DocxTable

/**
 * 生成 Word 文档。
 *
 * 与「直接压成单栏」的旧做法相比，这里尽量把版式信息也带过去：
 * - 侧栏模板用**无边框表格**还原双栏与侧栏底色，主栏与侧栏各持自己的段落流；
 * - 头像作为图片嵌入，横幅页眉用单元格底色还原（渐变只能用主色近似，docx 无渐变）；
 * - 分页无法与 PDF 完全一致，但保证「模块标题不与内容分离」「单条要点不被拆到两页」。
 *
 * 全部内容仍是真实段落与超链接，可以在 Word 里继续改字、改样式、生成目录。
 */
export async function buildDocx(opts: DocxBuildOptions): Promise<Blob> {
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    AlignmentType,
    BorderStyle,
    TabStopType,
    ExternalHyperlink,
    Table,
    TableRow,
    TableCell,
    TableLayoutType,
    ShadingType,
    WidthType,
    ImageRun,
  } = await import('docx')

  const { data, theme, sectionOrder, job, meta } = opts
  const options: DocxOptions = { ...DEFAULT_DOCX_OPTIONS, ...opts.options }

  // 预览里开了「压到一页」时，Word 也跟着收字号与段距，否则同一份内容会多出一页
  const scale = theme.compact ? clamp(theme.fitScale || 1, 0.5, 1) : 1
  const fontPt = theme.fontSize * scale
  const baseHalf = pt2hp(fontPt)

  const margin = mm2tw(theme.margin)
  const contentWidth = A4.width - margin * 2
  const accent = hex(theme.accent)
  const asideShade = tint(theme.accent, 0.92)
  const serif = theme.fontFamily === 'serif' || meta.id === 'academic'
  const eastAsia = serif ? '宋体' : '微软雅黑'
  const latin = serif ? 'Times New Roman' : 'Segoe UI'
  const lang = langOf(data)

  const INK = '1F2937'
  const MUTED = '6B7280'
  const RULE = 'DDE3EC'

  const run = (
    text: string,
    o: { bold?: boolean; size?: number; color?: string; italics?: boolean; characterSpacing?: number } = {},
  ) =>
    new TextRun({
      text,
      bold: o.bold,
      italics: o.italics,
      size: o.size ?? baseHalf,
      color: o.color ?? INK,
      characterSpacing: o.characterSpacing,
      font: { ascii: latin, eastAsia, hAnsi: latin },
    })

  const spacer = (pt = 6) =>
    new Paragraph({ spacing: { before: 0, after: pt2tw(pt * scale) }, children: [run('', { size: 2 })] })

  /* ---------------- 模块渲染（按目标列宽生成，主栏与侧栏各用一套） ---------------- */
  const renderer = (width: number, inAside = false) => {
    const title = (key: SectionKey) =>
      new Paragraph({
        // keepNext：标题不能落在页尾、内容跑到下一页（Word 分页错位最常见的一种）
        keepNext: true,
        keepLines: true,
        spacing: {
          before: pt2tw((inAside ? 7 : 11) * scale),
          after: pt2tw((inAside ? 2.5 : 3.5) * scale),
        },
        border: inAside ? undefined : { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 3 } },
        children: [
          run(sectionLabel(key, lang), {
            bold: true,
            size: pt2hp(fontPt * (inAside ? 0.94 : 1.05)),
            color: inAside ? MUTED : accent,
            characterSpacing: inAside ? 24 : 0,
          }),
        ],
      })

    const entry = (org: string, sub: string, date: string) =>
      new Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: pt2tw(3.5 * scale), after: pt2tw(1.5 * scale) },
        tabStops: [{ type: TabStopType.RIGHT, position: width }],
        children: [
          run(org, { bold: true }),
          ...(sub ? [run('  ·  ' + sub, { color: MUTED })] : []),
          ...(date ? [run('\t' + date, { color: MUTED, size: pt2hp(fontPt * 0.9) })] : []),
        ],
      })

    /** 侧栏太窄时右制表位会把标题挤断，改成「标题一行、日期一行」 */
    const entryStacked = (org: string, sub: string, date: string) => [
      new Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: pt2tw(3.5 * scale), after: 0 },
        children: [run(org, { bold: true })],
      }),
      new Paragraph({
        keepNext: true,
        keepLines: true,
        spacing: { before: 0, after: pt2tw(1.5 * scale) },
        children: [run([sub, date].filter(Boolean).join(' · '), { color: MUTED, size: pt2hp(fontPt * 0.88) })],
      }),
    ]

    const bullet = (text: string) =>
      new Paragraph({
        keepLines: true,
        spacing: { before: 0, after: pt2tw(2 * scale) },
        indent: { left: inAside ? 150 : 300, hanging: inAside ? 120 : 160 },
        children: [run('•  ' + text, { color: '374151' })],
      })

    /** 侧栏里的奖项/证书：一行标题 + 一行小字说明，不用右制表位 */
    const compactRow = (titleText: string, metaText: string) =>
      new Paragraph({
        spacing: { after: pt2tw(3 * scale) },
        children: [
          run(titleText, { size: pt2hp(fontPt * 0.94) }),
          ...(metaText ? [run('  ' + metaText, { color: MUTED, size: pt2hp(fontPt * 0.85) })] : []),
        ],
      })

    const section = (key: SectionKey): DocxParagraph[] => {
      const out: DocxParagraph[] = []
      switch (key) {
        case 'summary': {
          if (!data.summary.trim()) break
          out.push(title('summary'))
          out.push(new Paragraph({ spacing: { after: pt2tw(4 * scale) }, children: [run(data.summary)] }))
          break
        }
        case 'education': {
          if (!data.education.length) break
          out.push(title('education'))
          for (const e of data.education) {
            const sub = [e.degree, e.major].filter(Boolean).join(' · ')
            const date = dateRange(e.start, e.end, lang)
            if (inAside) out.push(...entryStacked(e.school, sub, date))
            else out.push(entry(e.school, sub, date))
            e.highlights.filter(Boolean).forEach((h) => out.push(bullet(h)))
          }
          break
        }
        case 'experience': {
          if (!data.experience.length) break
          out.push(title('experience'))
          for (const e of data.experience) {
            const sub = [e.role, e.location].filter(Boolean).join(' · ')
            const date = dateRange(e.start, e.end, lang)
            if (inAside) out.push(...entryStacked(e.company, sub, date))
            else out.push(entry(e.company, sub, date))
            rankBullets(e.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(bullet(b.text)))
          }
          break
        }
        case 'projects': {
          if (!data.projects.length) break
          out.push(title('projects'))
          for (const p of data.projects) {
            const date = dateRange(p.start, p.end, lang)
            if (inAside) out.push(...entryStacked(p.name, p.role, date))
            else out.push(entry(p.name, p.role, date))
            if (p.stack.length) {
              out.push(
                new Paragraph({
                  spacing: { after: pt2tw(2 * scale) },
                  children: [run(p.stack.join(' / '), { color: MUTED, size: pt2hp(fontPt * 0.9) })],
                }),
              )
            }
            rankBullets(p.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(bullet(b.text)))
            if (p.link) {
              const url = /^https?:\/\//i.test(p.link) ? p.link : `https://${p.link}`
              out.push(
                new Paragraph({
                  spacing: { after: pt2tw(2 * scale) },
                  children: [
                    new ExternalHyperlink({
                      link: url,
                      children: [
                        new TextRun({
                          text: p.link,
                          color: '4B5563',
                          underline: {},
                          size: pt2hp(fontPt * 0.88),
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
          out.push(title('skills'))
          for (const s of skills) {
            if (inAside) {
              out.push(
                new Paragraph({
                  keepNext: true,
                  spacing: { before: pt2tw(2 * scale), after: 0 },
                  children: [run(s.group || '技能', { bold: true, size: pt2hp(fontPt * 0.92) })],
                }),
                new Paragraph({
                  spacing: { after: pt2tw(3 * scale) },
                  children: [run(s.items.join(' · '), { color: '374151', size: pt2hp(fontPt * 0.92) })],
                }),
              )
            } else {
              out.push(
                new Paragraph({
                  spacing: { after: pt2tw(2.5 * scale) },
                  children: [run(`${s.group}：`, { bold: true }), run(s.items.join('、'))],
                }),
              )
            }
          }
          break
        }
        case 'awards': {
          const rows = data.awards.filter((a) => a.title)
          if (!rows.length) break
          out.push(title('awards'))
          for (const a of rows) {
            const metaText = [a.issuer, a.date].filter(Boolean).join(' · ')
            out.push(
              inAside
                ? compactRow(a.title, metaText)
                : new Paragraph({
                    spacing: { after: pt2tw(2 * scale) },
                    tabStops: [{ type: TabStopType.RIGHT, position: width }],
                    children: [run(a.title), run('\t' + metaText, { color: MUTED })],
                  }),
            )
          }
          break
        }
        case 'certificates': {
          const rows = data.certificates.filter((c) => c.name)
          if (!rows.length) break
          out.push(title('certificates'))
          for (const c of rows) {
            const metaText = [c.issuer, c.date].filter(Boolean).join(' · ')
            out.push(
              inAside
                ? compactRow(c.name, metaText)
                : new Paragraph({
                    spacing: { after: pt2tw(2 * scale) },
                    tabStops: [{ type: TabStopType.RIGHT, position: width }],
                    children: [run(c.name), run('\t' + metaText, { color: MUTED })],
                  }),
            )
          }
          break
        }
      }
      return out
    }

    return { title, entry, bullet, section }
  }

  /* ---------------- 抬头 ---------------- */
  const avatar = options.avatar && data.basics.avatar ? await resolveAvatar(data.basics.avatar) : null
  const useBand = options.band && (meta.header === 'band' || meta.header === 'aside') && meta.id !== 'academic'

  const headerParagraphs = (width: number): DocxParagraph[] => {
    const onBand = useBand
    const nameColor = onBand ? 'FFFFFF' : INK
    const subColor = onBand ? 'F1F5F9' : accent
    const mutedColor = onBand ? 'D8DEE9' : MUTED
    const linkColor = onBand ? 'FFFFFF' : '4B5563'

    const out: DocxParagraph[] = [
      new Paragraph({
        spacing: { before: 0, after: pt2tw(1.5 * scale) },
        children: [
          run(data.basics.name || '你的姓名', { bold: true, size: pt2hp(fontPt * 2.05), color: nameColor }),
        ],
      }),
    ]
    if (data.basics.title) {
      out.push(
        new Paragraph({
          spacing: { before: 0, after: pt2tw(3 * scale) },
          children: [run(data.basics.title, { color: subColor, size: pt2hp(fontPt * 1.12) })],
        }),
      )
    }

    const contacts = [data.basics.phone, data.basics.email, data.basics.city].filter(Boolean)
    const contactRuns: Array<DocxTextRun | DocxHyperlink> = []
    contacts.forEach((c, i) => {
      if (i > 0) contactRuns.push(run('  ·  ', { color: mutedColor }))
      contactRuns.push(run(c, { color: mutedColor }))
    })
    data.basics.links
      .filter((l) => l.url || l.label)
      .forEach((l) => {
        const url = /^https?:\/\//i.test(l.url) ? l.url : `https://${l.url}`
        if (contactRuns.length) contactRuns.push(run('  ·  ', { color: mutedColor }))
        contactRuns.push(
          new ExternalHyperlink({
            link: url,
            children: [
              new TextRun({
                text: l.label ? `${l.label}：${l.url || l.label}` : l.url || l.label,
                color: linkColor,
                underline: {},
                size: baseHalf,
                font: { ascii: latin, eastAsia, hAnsi: latin },
              }),
            ],
          }),
        )
      })

    out.push(
      new Paragraph({
        spacing: { before: 0, after: 0 },
        tabStops: [{ type: TabStopType.RIGHT, position: width }],
        border: onBand ? undefined : { bottom: { style: BorderStyle.SINGLE, size: 8, color: accent, space: 6 } },
        children: contactRuns.length ? contactRuns : [run('', { color: mutedColor })],
      }),
    )
    return out
  }

  const avatarParagraph = (boxMm: number) => {
    if (!avatar) return spacer(2)
    const px = Math.round((boxMm / 25.4) * 96)
    const height = Math.round(px * avatar.ratio)
    return new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 0, after: 0 },
      children: [
        new ImageRun({
          type: avatar.type,
          data: avatar.data,
          transformation: { width: px, height },
          altText: { name: data.basics.name || '头像', title: '头像', description: '简历头像' },
        }),
      ],
    })
  }

  /* ---------------- 版式组装 ---------------- */
  const sections = orderedSections(data, meta, sectionOrder)
  const asideKeys = meta.layout === 'single' ? [] : (meta.asideSections ?? [])
  const { main, aside } = resolveSections(data, meta, sectionOrder)
  const useAside = options.layout === 'template' && asideKeys.length > 0 && aside.length > 0 && main.length > 0

  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'auto' } as const
  const tableBorders = {
    top: noBorder,
    bottom: noBorder,
    left: noBorder,
    right: noBorder,
    insideHorizontal: noBorder,
    insideVertical: noBorder,
  }
  const noMargins = { top: 0, bottom: 0, left: 0, right: 0 }

  const body: Box[] = []

  if (useAside) {
    const asideMm = clamp(meta.asideWidth ?? 58, 42, 78)
    const asideW = mm2tw(asideMm)
    const gutter = mm2tw(5)
    const padX = mm2tw(4)
    const mainW = contentWidth - asideW
    const mainTextW = mainW - gutter
    const asideTextW = asideW - padX * 2
    const asideFirst = meta.layout === 'aside-left'

    const mainPara = main.flatMap((k) => renderer(mainTextW).section(k))
    const asidePara = aside.flatMap((k) => renderer(asideTextW, true).section(k))

    const mainCell = new TableCell({
      width: { size: mainW, type: WidthType.DXA },
      margins: asideFirst ? { ...noMargins, left: gutter } : { ...noMargins, right: gutter },
      children: mainPara.length ? mainPara : [spacer(2)],
    })
    const asideCell = new TableCell({
      width: { size: asideW, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: asideShade },
      margins: { top: mm2tw(4), bottom: mm2tw(4), left: padX, right: padX },
      children: asidePara.length ? asidePara : [spacer(2)],
    })

    const headPadX = useBand ? mm2tw(5) : 0
    const innerW = contentWidth - headPadX * 2
    const avatarW = mm2tw(24)
    const headerChildren: Box[] = avatar
      ? [
          new Table({
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: innerW - avatarW - mm2tw(3), type: WidthType.DXA },
                    margins: noMargins,
                    children: headerParagraphs(innerW - avatarW - mm2tw(3)),
                  }),
                  new TableCell({
                    width: { size: avatarW, type: WidthType.DXA },
                    margins: noMargins,
                    children: [avatarParagraph(20)],
                  }),
                ],
              }),
            ],
            width: { size: innerW, type: WidthType.DXA },
            columnWidths: [innerW - avatarW - mm2tw(3), avatarW],
            layout: TableLayoutType.FIXED,
            borders: tableBorders,
            margins: noMargins,
          }),
          spacer(1),
        ]
      : headerParagraphs(contentWidth - (useBand ? mm2tw(10) : 0))

    const headerCell = new TableCell({
      width: { size: contentWidth, type: WidthType.DXA },
      columnSpan: 2,
      shading: useBand ? { type: ShadingType.CLEAR, color: 'auto', fill: accent } : undefined,
      margins: useBand
        ? { top: mm2tw(6), bottom: mm2tw(5), left: headPadX, right: headPadX }
        : { top: 0, bottom: mm2tw(3), left: 0, right: 0 },
      children: headerChildren,
    })

    body.push(
      new Table({
        rows: [
          new TableRow({ children: [headerCell] }),
          new TableRow({ children: asideFirst ? [asideCell, mainCell] : [mainCell, asideCell] }),
        ],
        width: { size: contentWidth, type: WidthType.DXA },
        columnWidths: asideFirst ? [asideW, mainW] : [mainW, asideW],
        layout: TableLayoutType.FIXED,
        borders: tableBorders,
        margins: noMargins,
      }),
    )
  } else {
    const r = renderer(contentWidth)

    if (useBand || avatar) {
      const avatarW = mm2tw(26)
      const headerWidth = avatar ? contentWidth - avatarW : contentWidth
      const bandShade = useBand ? { type: ShadingType.CLEAR, color: 'auto' as const, fill: accent } : undefined
      const cells = [
        new TableCell({
          width: { size: headerWidth, type: WidthType.DXA },
          shading: bandShade,
          margins: useBand
            ? { top: mm2tw(6), bottom: mm2tw(5), left: mm2tw(5), right: avatar ? mm2tw(4) : mm2tw(5) }
            : { top: 0, bottom: mm2tw(3), left: 0, right: avatar ? mm2tw(4) : 0 },
          children: headerParagraphs(headerWidth - (useBand ? mm2tw(9) : 0)),
        }),
      ]
      if (avatar) {
        cells.push(
          new TableCell({
            width: { size: avatarW, type: WidthType.DXA },
            shading: bandShade,
            margins: useBand
              ? { top: mm2tw(6), bottom: mm2tw(5), left: 0, right: mm2tw(5) }
              : noMargins,
            children: [avatarParagraph(22)],
          }),
        )
      }
      body.push(
        new Table({
          rows: [new TableRow({ children: cells })],
          width: { size: contentWidth, type: WidthType.DXA },
          columnWidths: avatar ? [headerWidth, avatarW] : [contentWidth],
          layout: TableLayoutType.FIXED,
          borders: tableBorders,
          margins: noMargins,
        }),
      )
      body.push(spacer(7))
    } else {
      body.push(...headerParagraphs(contentWidth))
      body.push(spacer(7))
    }

    body.push(...sections.flatMap((k) => r.section(k)))
  }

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
        children: body,
      },
    ],
  })

  return Packer.toBlob(doc)
}
