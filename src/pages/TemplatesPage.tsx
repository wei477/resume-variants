import { TEMPLATES } from '@/templates/registry'
import { useEffectiveOrder, useResumeStore } from '@/store/useResumeStore'
import { Button, Icon } from '@/components/ui'
import { themeForTemplate } from '@/lib/theme'
import { cx } from '@/lib/utils'

const MM_PX = 96 / 25.4
const CARD_W = 208
const SCALE = CARD_W / (210 * MM_PX)

function LivePreview({ templateId }: { templateId: string }) {
  const data = useResumeStore((s) => s.data)
  const theme = useResumeStore((s) => s.theme)
  const order = useEffectiveOrder()
  const activeJobId = useResumeStore((s) => s.activeJobId)
  const jobs = useResumeStore((s) => s.jobs)
  const entry = TEMPLATES.find((t) => t.meta.id === templateId)!
  const job = jobs.find((j) => j.id === activeJobId) ?? null
  const { Component, meta } = entry

  return (
    <div className="relative overflow-hidden rounded-t-xl bg-slate-100" style={{ height: CARD_W * 1.414 }}>
      <div
        style={{
          width: '210mm',
          transform: `scale(${SCALE})`,
          transformOrigin: 'top left',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
        className="[&_.rs-page]:shadow-sm"
      >
        <Component
          data={data}
          theme={themeForTemplate(theme, meta)}
          sectionOrder={order}
          job={job}
          meta={meta}
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-slate-100 to-transparent" />
    </div>
  )
}

export function TemplatesPage({ onUse }: { onUse: () => void }) {
  const templateId = useResumeStore((s) => s.templateId)
  const setTemplate = useResumeStore((s) => s.setTemplate)

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[17px] font-semibold text-slate-900">模板库</h1>
          <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-slate-500">
            共 {TEMPLATES.length} 套模板。每套都是「一份内容 + 一套排版」，切换模板不会改动你的资料；主题色、字号、行距可统一调节。
            下面是使用你当前资料实时渲染的预览。
          </p>
        </div>
        <Button variant="primary" icon="layout" onClick={onUse}>
          回到编辑
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {TEMPLATES.map((t) => {
          const active = t.meta.id === templateId
          return (
            <div
              key={t.meta.id}
              className={cx(
                'overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-panel',
                active ? 'border-accent ring-2 ring-accent/15' : 'border-slate-200',
              )}
            >
              <div className="relative">
                <LivePreview templateId={t.meta.id} />
                <span className="absolute left-2 top-2 rounded bg-white/85 px-1.5 py-0.5 text-[9.5px] font-medium text-slate-500 backdrop-blur">
                  {t.meta.group ?? '模板'}
                </span>
                {t.meta.singlePage && (
                  <span className="absolute right-2 top-2 rounded bg-slate-900/70 px-1.5 py-0.5 text-[9.5px] font-medium text-white backdrop-blur">
                    单页
                  </span>
                )}
              </div>
              <div className="border-t border-slate-100 p-3">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-[13px] font-semibold text-slate-800">{t.meta.name}</h3>
                  {active && (
                    <span className="ml-auto rounded bg-accent-soft px-1.5 py-0.5 text-[9.5px] font-medium text-accent-deep">
                      使用中
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[10.5px] text-slate-400">{t.meta.fit}</p>
                <p className="mt-1.5 line-clamp-2 min-h-8 text-[11px] leading-relaxed text-slate-500">
                  {t.meta.description}
                </p>
                <button
                  onClick={() => setTemplate(t.meta.id, t.meta.accent)}
                  disabled={active}
                  className={cx(
                    'mt-2 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-[11.5px] font-medium transition-colors',
                    active
                      ? 'cursor-default bg-slate-50 text-slate-400'
                      : 'bg-slate-900 text-white hover:bg-slate-800',
                  )}
                >
                  {active ? (
                    '当前模板'
                  ) : (
                    <>
                      <Icon name="check" className="h-3 w-3" />
                      使用此模板
                    </>
                  )}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 p-4">
        <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-700">
          <Icon name="grid" className="h-3.5 w-3.5 text-slate-400" />
          怎么新增一套模板
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          在 <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10.5px]">src/templates/</code> 下新建一个目录，
          放入 <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10.5px]">meta.json</code>（名称、适用岗位、是否单页、布局方式）
          和 <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10.5px]">Template.tsx</code>，
          再到 <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10.5px]">resume.css</code> 里加一个对应变体即可。
          注册表通过目录自动发现，不需要改动任何业务代码。
        </p>
      </div>
    </div>
  )
}
