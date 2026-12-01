import { useEffect, useRef, useState } from 'react'
import { getTemplate, TEMPLATES } from '@/templates/registry'
import type { LayoutInfo } from '@/templates/shared/ResumeDoc'
import { themeForTemplate } from '@/lib/theme'
import { DEFAULT_THEME, useEffectiveOrder, useResumeStore } from '@/store/useResumeStore'
import { Button, Icon, IconButton, Segmented, Slider, Switch } from '@/components/ui'
import { cx } from '@/lib/utils'

const MM_PX = 96 / 25.4
const PAGE_W = 210 * MM_PX

const ACCENTS = ['#3b5bdb', '#0f766e', '#6366f1', '#db2777', '#b45309', '#111111', '#1d4ed8', '#475569']

export function ThemeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const theme = useResumeStore((s) => s.theme)
  const setTheme = useResumeStore((s) => s.setTheme)
  const templateId = useResumeStore((s) => s.templateId)
  const language = useResumeStore((s) => s.data.meta.language)
  const setLanguage = useResumeStore((s) => s.setLanguage)
  // 未手动改色时，面板要显示当前模板的设计主色
  const accent = themeForTemplate(theme, getTemplate(templateId).meta).accent

  if (!open) return null
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div className="fixed right-3 top-[62px] z-40 w-[268px] animate-fade-up rounded-xl border border-slate-200 bg-white p-3.5 shadow-panel">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[12.5px] font-semibold text-slate-800">外观与排版</h3>
          <IconButton icon="close" label="关闭" onClick={onClose} />
        </div>

        <div className="space-y-3.5">
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-slate-500">主题色</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {ACCENTS.map((c) => (
                <button
                  key={c}
                  onClick={() => setTheme({ accent: c })}
                  className={cx(
                    'h-6 w-6 rounded-md ring-offset-2 transition-transform hover:scale-110',
                    accent.toLowerCase() === c.toLowerCase() && 'ring-2 ring-slate-400',
                  )}
                  style={{ background: c }}
                  aria-label={`主题色 ${c}`}
                />
              ))}
              <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-md border border-slate-200 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]">
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => setTheme({ accent: e.target.value })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>

          <Slider label="正文字号" value={theme.fontSize} min={8.5} max={12.5} step={0.5} unit="pt" onChange={(v) => setTheme({ fontSize: v })} />
          <Slider label="行距" value={theme.lineHeight} min={1.3} max={2} step={0.02} onChange={(v) => setTheme({ lineHeight: v })} />
          <Slider label="页边距" value={theme.margin} min={8} max={24} step={1} unit="mm" onChange={(v) => setTheme({ margin: v })} />
          <Slider label="模块间距" value={theme.sectionGap} min={6} max={24} step={1} unit="pt" onChange={(v) => setTheme({ sectionGap: v })} />

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-slate-500">简历语言</p>
            <Segmented
              value={language}
              onChange={(v) => setLanguage(v)}
              options={[
                { value: 'zh', label: '中文' },
                { value: 'en', label: 'English' },
              ]}
            />
            <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
              只影响模块标题与「至今 → Present」，正文仍需你自己写。
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-slate-500">字体</p>
            <Segmented
              value={theme.fontFamily}
              onChange={(v) => setTheme({ fontFamily: v })}
              options={[
                { value: 'auto', label: '跟随模板' },
                { value: 'sans', label: '黑体' },
                { value: 'serif', label: '宋体' },
              ]}
            />
          </div>

          <div className="rounded-lg bg-slate-50 p-2.5">
            <Switch
              checked={theme.compact}
              onChange={(v) => setTheme({ compact: v, fitScale: v ? theme.fitScale : 1 })}
              label="单页压缩"
              description="按比例收紧字号与间距，把内容压进一页。适合明确要求一页纸的投递。"
            />
          </div>

          <button
            onClick={() => setTheme({ ...DEFAULT_THEME, accent: getTemplate(templateId).meta.accent, accentCustom: false })}
            className="w-full rounded-lg border border-slate-200 py-1.5 text-[11.5px] text-slate-500 hover:bg-slate-50"
          >
            恢复默认外观
          </button>
        </div>
      </div>
    </>
  )
}

export function PreviewPane({
  onInfo,
  onExport,
  onThemeOpen,
}: {
  onInfo: (info: LayoutInfo) => void
  onExport: () => void
  onThemeOpen: () => void
}) {
  const data = useResumeStore((s) => s.data)
  const theme = useResumeStore((s) => s.theme)
  const sectionOrder = useEffectiveOrder()
  const templateId = useResumeStore((s) => s.templateId)
  const setTemplate = useResumeStore((s) => s.setTemplate)
  const activeJobId = useResumeStore((s) => s.activeJobId)
  const jobs = useResumeStore((s) => s.jobs)
  const setTheme = useResumeStore((s) => s.setTheme)

  const { Component, meta } = getTemplate(templateId)
  const job = jobs.find((j) => j.id === activeJobId) ?? null

  const viewportRef = useRef<HTMLDivElement>(null)
  const docRef = useRef<HTMLDivElement>(null)
  const [avail, setAvail] = useState(720)
  const [docH, setDocH] = useState(1123)
  const [zoom, setZoom] = useState<'fit' | number>('fit')
  const [info, setInfo] = useState<LayoutInfo>({ pages: 1, fitScale: 1, lastPageFill: 1 })

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setAvail(entry.contentRect.width))
    ro.observe(el)
    setAvail(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = docRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setDocH(el.offsetHeight))
    ro.observe(el)
    setDocH(el.offsetHeight)
    return () => ro.disconnect()
  })

  const scale = zoom === 'fit' ? Math.min(1, (avail - 56) / PAGE_W) : zoom
  const overflow = info.pages > 1
  // 方案 v2 第 6 节：压缩下限以纸面字号不低于 9 磅为准
  const MIN_PT = 9
  const minScale = Math.min(1, Math.max(0.5, MIN_PT / theme.fontSize))
  // 留 0.5% 容差：刚好卡在下限时不再提供「压到一页」，避免点了没反应
  const hitFloor = info.fitScale < minScale - 0.005
  const canCompress = !theme.compact && info.fitScale < 0.995 && info.pages > 1 && !hitFloor

  const handleInfo = (v: LayoutInfo) => {
    setInfo(v)
    onInfo(v)
    // 压缩模式下自动收敛：字号的缩放与行高、固定间距不是严格线性，
    // 一次估算常常差几个像素，这里按实测比例再逼近一次（每次严格递减，最低 72%）
    if (theme.compact && v.pages > 1) {
      const cur = theme.fitScale || 1
      const next = Math.max(minScale, Math.min(1, cur * v.fitScale * 0.995))
      if (next < cur - 0.004) setTheme({ fitScale: next })
    }
  }

  const sparseTail = info.pages > 1 && info.lastPageFill < 0.42
  // 压缩开启后即使已经压到一页，也要保留提示条，否则用户无法撤销
  const showTip = theme.compact || (info.pages > 1 && (meta.singlePage || sparseTail))

  return (
    <div className="flex h-full flex-col bg-slate-100/70">
      {/* 工具条 */}
      <div className="flex h-11 flex-none items-center gap-2 border-b border-slate-200 bg-white/80 px-3 backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {TEMPLATES.map((t) => (
            <button
              key={t.meta.id}
              onClick={() => setTemplate(t.meta.id, t.meta.accent)}
              className={cx(
                'flex-none rounded-md px-2 py-1 text-[11.5px] transition-colors',
                t.meta.id === templateId
                  ? 'bg-accent-soft font-medium text-accent-deep'
                  : 'text-slate-500 hover:bg-slate-100',
              )}
            >
              {t.meta.name}
            </button>
          ))}
        </div>

        <span
          className={cx(
            'flex flex-none items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums',
            overflow ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500',
          )}
          title={overflow ? '内容超过一页' : '当前页数'}
        >
          <Icon name="file" className="h-3 w-3" />
          {info.pages} 页
        </span>

        <div className="flex flex-none items-center gap-0.5">
          <IconButton icon="minus" label="缩小" onClick={() => setZoom(Math.max(0.4, Number(scale.toFixed(2)) - 0.1))} />
          <button
            onClick={() => setZoom('fit')}
            className="min-w-11 text-center font-mono text-[11px] text-slate-500 hover:text-slate-800"
            title="点击适应宽度"
          >
            {Math.round(scale * 100)}%
          </button>
          <IconButton icon="plus" label="放大" onClick={() => setZoom(Math.min(1.6, Number(scale.toFixed(2)) + 0.1))} />
        </div>
        <IconButton icon="settings" label="外观设置" onClick={onThemeOpen} />
        <Button size="sm" icon="download" variant="primary" onClick={onExport} className="hidden lg:inline-flex">
          导出
        </Button>
      </div>

      {/* 提示条 */}
      {showTip && (
        <div className="flex flex-none items-center gap-2 border-b border-amber-100 bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800">
          <Icon name="alert" className="h-3.5 w-3.5 flex-none" />
          <span className="flex-1">
            {theme.compact ? (
              info.pages > 1 ? (
                <>
                  已压到 {MIN_PT} 磅下限（{Math.round((theme.fitScale || 1) * 100)}%），仍有 {info.pages} 页。
                  再压字号就会影响阅读，建议删减内容，或换用更紧凑的模板。
                </>
              ) : (
                <>已按 {Math.round((theme.fitScale || 1) * 100)}% 收紧，内容已压到一页。</>
              )
            ) : hitFloor ? (
              <>
                内容需要压缩到 {Math.round(info.fitScale * 100)}%，但再压字号就会低于 {MIN_PT} 磅。
                建议删减内容，而不是继续缩小字号。
              </>
            ) : sparseTail ? (
              <>
                第 {info.pages} 页只有 {Math.round(info.lastPageFill * 100)}% 的内容，看起来是「孤页」。
                压缩到 {Math.round(info.fitScale * 100)}% 就能放下一页。
              </>
            ) : (
              <>
                当前内容有 {info.pages} 页{meta.singlePage ? '，该模板建议单页' : ''}。
              </>
            )}
          </span>
          {canCompress && (
            <button
              onClick={() => setTheme({ compact: true, fitScale: Math.max(minScale, info.fitScale) })}
              className="flex-none rounded bg-amber-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-amber-700"
            >
              压到一页
            </button>
          )}
          {theme.compact && (
            <button
              onClick={() => setTheme({ compact: false, fitScale: 1 })}
              className="flex-none rounded border border-amber-300 px-2 py-0.5 text-[11px] text-amber-800 hover:bg-amber-100"
            >
              撤销压缩
            </button>
          )}
        </div>
      )}

      {/* 画布 */}
      <div ref={viewportRef} className="min-h-0 flex-1 overflow-auto px-6 py-6">
        <div
          className="relative mx-auto"
          style={{ width: PAGE_W * scale, height: Math.max(docH * scale, 200) }}
        >
          <div
            ref={docRef}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '210mm',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="[&_.rs-page]:mb-4 [&_.rs-page]:shadow-sheet [&_.rs-page]:ring-1 [&_.rs-page]:ring-slate-900/5"
          >
            <Component
              data={data}
              theme={themeForTemplate(theme, meta)}
              sectionOrder={sectionOrder}
              job={job}
              meta={meta}
              onLayout={handleInfo}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
