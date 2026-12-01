import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { JobVersion, ResumeData, SectionKey, TemplateMeta, ThemeConfig } from '@/types/resume'
import { buildBlocks, resolveSections, type Block } from './blocks'
import { ASIDE_LABELS, langOf, sectionLabel } from '@/lib/labels'
import { dateRange } from '@/lib/utils'
import { BlockView } from './BlockView'

const MM_PX = 96 / 25.4
const PAGE_H_MM = 297
const PAGE_W_MM = 210

const FONT_SANS =
  "'PingFang SC','Microsoft YaHei','Source Han Sans SC','Noto Sans SC','Source Han Sans CN',Inter,system-ui,sans-serif"
const FONT_SERIF =
  "'Songti SC','SimSun','Source Han Serif SC','Noto Serif SC','Times New Roman',Georgia,serif"
const FONT_LATIN =
  "Inter,'Segoe UI',-apple-system,'Helvetica Neue',Helvetica,Arial,'PingFang SC','Microsoft YaHei',sans-serif"

export interface LayoutInfo {
  pages: number
  fitScale: number
  /** 最后一页的填充率 0–1 */
  lastPageFill: number
}

export interface TemplateProps {
  data: ResumeData
  theme: ThemeConfig
  sectionOrder: SectionKey[]
  job?: JobVersion | null
  meta: TemplateMeta
  /** 版面回调：页数、压到一页所需系数、末页填充率（末页过空时提示压缩） */
  onLayout?: (info: LayoutInfo) => void
}

interface PaginateInput {
  blocks: Block[]
  /** 到下一个块顶部的距离（含塌陷后的间距），用于推进游标 */
  advances: Map<string, number>
  /** 块自身高度，用于判断是否放得下 */
  raws: Map<string, number>
  contentH: number
  /** 首块之前（页眉、横幅）实际占掉的高度，作为第一页的起始游标 */
  startOffset: number
}

/**
 * 分页：把「块」按高度装进 A4 页面。
 * 规则：
 * 1. 模块标题不能孤立在页尾 —— 必须与后一块同页；
 * 2. 条目（一段经历 / 一个项目）不跨页截断；
 * 3. 跨页续接的模块，在新页补一个「（续）」标题。
 */
function paginate({ blocks, advances, raws, contentH, startOffset }: PaginateInput): Block[][] {
  const pages: Block[][] = []
  let cur: Block[] = []
  // 第一页的可用高度要扣掉页眉；用「起始游标」表达，避免负外边距的横幅被重复计算
  let used = Math.max(0, Math.min(startOffset, contentH * 0.7))
  let cap = contentH
  let openSection: SectionKey | null = null

  const flush = () => {
    if (cur.length) pages.push(cur)
    cur = []
    used = 0
    cap = contentH
  }

  const pushContTitle = (section: SectionKey) => {
    cur.push({ kind: 'title', id: `t:${section}@${pages.length}`, section, cont: true })
    used += advances.get(`t:${section}`) ?? 0
  }

  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i]
    const adv = advances.get(b.id) ?? 0
    const raw = raws.get(b.id) ?? adv

    if (b.kind === 'title') {
      const next = blocks[i + 1]
      const nextRaw = next ? (raws.get(next.id) ?? 0) : 0
      // 标题 + 下一块必须同页（adv 已含标题后面的间距）
      if (cur.length > 0 && used + adv + nextRaw > cap) flush()
      cur.push(b)
      used += adv
      openSection = b.section
      continue
    }

    if (cur.length > 0 && used + raw > cap) {
      flush()
      if (b.section === openSection) pushContTitle(b.section)
    }
    cur.push(b)
    used += adv
    openSection = b.section
  }
  if (cur.length) pages.push(cur)

  // 后处理：整页只剩一个标题 → 并入下一页
  for (let i = pages.length - 2; i >= 0; i -= 1) {
    const p = pages[i]
    if (p.length === 1 && p[0].kind === 'title') {
      pages[i + 1] = [...p, ...pages[i + 1]]
      pages.splice(i, 1)
    }
  }

  return pages.length ? pages : [[]]
}

function HeaderBlock({
  data,
  meta,
  refEl,
}: {
  data: ResumeData
  meta: TemplateMeta
  refEl?: React.Ref<HTMLDivElement>
}) {
  const { basics } = data
  const contacts = [basics.phone, basics.email, basics.city].filter(Boolean)
  const links = basics.links.filter((l) => l.url || l.label)
  const showAvatar = meta.supportsAvatar && !!basics.avatar
  const href = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`)
  return (
    <header className="rs-head" ref={refEl}>
      <div className="rs-head__body">
        <h1 className="rs-head__name">{basics.name || '你的姓名'}</h1>
        {basics.title && <div className="rs-head__title">{basics.title}</div>}
        {(contacts.length > 0 || links.length > 0) && (
          <div className="rs-head__contact">
            {contacts.map((c) => (
              <span key={c}>{c}</span>
            ))}
            {links.map((l) => (
              <span key={l.id}>
                {l.label && <span className="rs-head__label">{l.label}</span>}
                <a href={href(l.url || l.label)} rel="noreferrer">{l.url || l.label}</a>
              </span>
            ))}
          </div>
        )}
      </div>
      {showAvatar && <img className="rs-head__avatar" src={basics.avatar} alt="" />}
    </header>
  )
}

function AsideBlock({ data, keys }: { data: ResumeData; keys: SectionKey[] }) {
  const lang = langOf(data)
  const L = ASIDE_LABELS[lang]
  return (
    <>
      {keys.map((key) => {
        if (key === 'skills') {
          return (
            <section className="rs-aside-section" key={key} data-section="skills">
              <h2 className="rs-aside-label">{L.skills}</h2>
              <div className="rs-aside-skills">
                {data.skills
                  .filter((s) => s.group || s.items.length)
                  .map((s) => (
                    <div key={s.id}>
                      {s.group && <div className="rs-aside-skills__group">{s.group}</div>}
                      <div className="rs-aside-skills__items">{s.items.join('、')}</div>
                    </div>
                  ))}
              </div>
            </section>
          )
        }
        if (key === 'certificates') {
          return (
            <section className="rs-aside-section" key={key} data-section="certificates">
              <h2 className="rs-aside-label">{L.certificates}</h2>
              <div className="rs-aside-contact">
                {data.certificates
                  .filter((c) => c.name)
                  .map((c) => (
                    <span key={c.id}>
                      <b>{c.name}</b>
                      {c.date ? ` · ${c.date}` : ''}
                    </span>
                  ))}
              </div>
            </section>
          )
        }
        if (key === 'awards') {
          return (
            <section className="rs-aside-section" key={key} data-section="awards">
              <h2 className="rs-aside-label">{L.awards}</h2>
              <div className="rs-aside-contact">
                {data.awards
                  .filter((a) => a.title)
                  .map((a) => (
                    <span key={a.id}>
                      <b>{a.title}</b>
                      {a.date ? ` · ${a.date}` : ''}
                    </span>
                  ))}
              </div>
            </section>
          )
        }
        // 教育 / 经历 / 项目：侧栏里压成「标题 + 一行副标题」，不再拼成一句话
        if (key === 'education' || key === 'experience' || key === 'projects') {
          const rows =
            key === 'education'
              ? data.education.map((e) => ({
                  id: e.id,
                  title: e.school,
                  sub: [e.degree, e.major].filter(Boolean).join(' · '),
                  date: dateRange(e.start, e.end, lang),
                  notes: e.highlights.filter(Boolean),
                }))
              : key === 'experience'
                ? data.experience.map((e) => ({
                    id: e.id,
                    title: e.company,
                    sub: e.role,
                    date: dateRange(e.start, e.end, lang),
                    notes: [] as string[],
                  }))
                : data.projects.map((p) => ({
                    id: p.id,
                    title: p.name,
                    sub: p.role,
                    date: dateRange(p.start, p.end, lang),
                    notes: [] as string[],
                  }))

          if (!rows.some((r) => r.title || r.sub)) return null
          return (
            <section className="rs-aside-section" key={key} data-section={key}>
              <h2 className="rs-aside-label">{sectionLabel(key, lang)}</h2>
              <div className="rs-aside-entries">
                {rows.map((r) => (
                  <div className="rs-aside-entry" key={r.id}>
                    {r.title && <div className="rs-aside-entry__title">{r.title}</div>}
                    {(r.sub || r.date) && (
                      <div className="rs-aside-entry__meta">{[r.sub, r.date].filter(Boolean).join(' · ')}</div>
                    )}
                    {r.notes.length > 0 && (
                      <ul className="rs-aside-entry__notes">
                        {r.notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )
        }

        // 简介：一段文字
        if (!data.summary.trim()) return null
        return (
          <section className="rs-aside-section" key={key} data-section={key}>
            <h2 className="rs-aside-label">{sectionLabel(key, lang)}</h2>
            <div className="rs-aside-contact">{data.summary}</div>
          </section>
        )
      })}
    </>
  )
}

export function ResumeDoc({ data, theme, sectionOrder, meta, job, onLayout }: TemplateProps) {
  const { main, aside } = useMemo(() => resolveSections(data, meta, sectionOrder), [data, meta, sectionOrder])
  const blocks = useMemo(() => buildBlocks(data, main, job), [data, main, job])
  const orderedKeys = useMemo(() => [...main, ...aside], [main, aside])

  const [pages, setPages] = useState<Block[][] | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const layoutCb = useRef(onLayout)
  layoutCb.current = onLayout

  const scale = theme.compact ? Math.min(1, Math.max(0.5, theme.fitScale || 1)) : 1

  const styleVars = useMemo(() => {
    const vars: Record<string, string> = {
      '--rs-accent': theme.accent,
      '--rs-fs': `${(theme.fontSize * scale).toFixed(2)}pt`,
      '--rs-lh': String(theme.lineHeight),
      '--rs-margin': `${theme.margin}mm`,
      '--rs-gap': `${(theme.sectionGap * scale).toFixed(2)}pt`,
      '--rs-aside-w': `${meta.asideWidth ?? 60}mm`,
      '--rs-band-bg': `color-mix(in srgb, ${theme.accent} 26%, #0f172a)`,
    }
    if (theme.fontFamily === 'sans') vars['--rs-font'] = FONT_SANS
    if (theme.fontFamily === 'serif') vars['--rs-font'] = FONT_SERIF
    // 英文简历在「跟随模板」时切到拉丁字体栈，避免中文字体的西文观感
    if (theme.fontFamily === 'auto' && langOf(data) === 'en') vars['--rs-font'] = FONT_LATIN
    return vars as CSSProperties
  }, [theme, scale, meta.asideWidth])

  const headerInMain = meta.header !== 'band' && meta.header !== 'aside'
  const headerInAside = meta.header === 'aside'
  const hasAside = aside.length > 0

  const layout = useCallback(() => {
    const stage = stageRef.current
    if (!stage) return
    // 留 2px 余量，避免取整/浮点导致内容顶出页面
    const contentH = (PAGE_H_MM - 2 * theme.margin) * MM_PX - 2
    // 只量主栏：侧栏块与主栏并排，混在一起会把游标算乱
    const mainEl = stage.querySelector<HTMLElement>('.rs-main')
    const els = Array.from((mainEl ?? stage).querySelectorAll<HTMLElement>('[data-bid]'))
    const pageEl = stage.querySelector<HTMLElement>('.rs-page')
    const pageTop = pageEl?.getBoundingClientRect().top ?? 0
    const tops = els.map((el) => el.getBoundingClientRect().top - pageTop)
    const advances = new Map<string, number>()
    const raws = new Map<string, number>()

    els.forEach((el, i) => {
      const id = el.dataset.bid ?? ''
      const h = el.getBoundingClientRect().height
      const mb = parseFloat(getComputedStyle(el).marginBottom) || 0
      // 与下一个块的顶部距离 = 真实占用（已含外边距塌陷后的间距）
      const adv = i < els.length - 1 ? Math.max(0, tops[i + 1] - tops[i]) : h
      advances.set(id, adv)
      // raw 只放块自身高度：间距已经包含在 adv 里，重复计入会让每页少放一个块
      raws.set(id, h + (i === els.length - 1 ? mb : 0))
    })

    // 首块之前被页眉 / 横幅占掉的高度：直接量，不再猜
    const startOffset = tops.length ? Math.max(0, tops[0] - theme.margin * MM_PX) : 0

    const next = paginate({ blocks, advances, raws, contentH, startOffset })
    setPages(next)

    const usedOf = (list: Block[]) => list.reduce((a, b) => a + (advances.get(b.id) ?? 0), 0)
    const lastPage = next[next.length - 1] ?? []
    const lastCap = next.length === 1 ? Math.max(contentH - startOffset, contentH * 0.3) : contentH
    const lastPageFill = lastCap > 0 ? Math.min(1, usedOf(lastPage) / lastCap) : 1

    const total = [...advances.values()].reduce((a, b) => a + b, 0) + startOffset
    const fitScale = total > 0 ? Math.min(1, contentH / total) : 1
    layoutCb.current?.({ pages: next.length, fitScale, lastPageFill })
  }, [blocks, theme.margin])

  useLayoutEffect(() => {
    layout()
  }, [
    layout,
    theme.fontFamily,
    theme.fontSize,
    theme.lineHeight,
    theme.sectionGap,
    theme.accent,
    theme.compact,
    scale,
  ])

  useEffect(() => {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (!fonts) return
    let cancelled = false
    fonts.ready.then(() => {
      if (!cancelled) layout()
    })
    return () => {
      cancelled = true
    }
  }, [layout])

  const ordOf = useCallback((section: SectionKey) => orderedKeys.indexOf(section), [orderedKeys])
  const numbered = meta.id === 'academic'

  return (
    <div className="rs-doc" data-template={meta.id} style={styleVars}>
      {/* 测量层：portal 到 body，避免被预览容器的 transform/zoom 影响测量结果 */}
      {createPortal(
        <div className="rs-measure" aria-hidden="true" ref={stageRef}>
        <div className="rs-doc" style={styleVars}>
        <div className={`rs-page rs-v-${meta.id} rs-layout-${meta.layout}`}>
          <div className="rs-page-inner">
            {meta.header === 'band' && <HeaderBlock data={data} meta={meta} refEl={headerRef} />}
            <div className="rs-cols">
              <main className="rs-main">
                {headerInMain && <HeaderBlock data={data} meta={meta} refEl={headerRef} />}
                {blocks.map((b, i) => (
                  <BlockView
                    key={b.id}
                    block={b}
                    data={data}
                    showTags={false}
                    first={i === 0}
                    ordOf={ordOf}
                    numbered={numbered}
                  />
                ))}
              </main>
              {hasAside && (
                <aside className="rs-aside">
                  {headerInAside && <HeaderBlock data={data} meta={meta} />}
                  <AsideBlock data={data} keys={aside} />
                </aside>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>,
        document.body,
      )}

      <div className="rs-pages">
        {(pages ?? []).map((pageBlocks, pageIndex) => (
          <div className={`rs-page rs-v-${meta.id} rs-layout-${meta.layout}`} data-page={pageIndex} key={pageIndex}>
            <div className="rs-page-inner">
              {meta.header === 'band' && pageIndex === 0 && <HeaderBlock data={data} meta={meta} />}
              <div className="rs-cols">
                <main className="rs-main">
                  {headerInMain && pageIndex === 0 && <HeaderBlock data={data} meta={meta} />}
                  {pageBlocks.map((b, i) => (
                    <BlockView
                      key={`${b.id}-${pageIndex}-${i}`}
                      block={b}
                      data={data}
                      showTags={false}
                      first={i === 0 && !(headerInMain && pageIndex === 0)}
                      ordOf={ordOf}
                      numbered={numbered}
                    />
                  ))}
                </main>
                {hasAside && (
                  <aside className="rs-aside">
                    {pageIndex === 0 && headerInAside && <HeaderBlock data={data} meta={meta} />}
                    {pageIndex === 0 && <AsideBlock data={data} keys={aside} />}
                  </aside>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export const PAGE_SIZE = { widthMm: PAGE_W_MM, heightMm: PAGE_H_MM }
