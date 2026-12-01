import { useMemo, useState } from 'react'
import { useEffectiveOrder, useResumeStore } from '@/store/useResumeStore'
import { TEMPLATES } from '@/templates/registry'
import { ZipBuilder } from '@/lib/zip'
import { runExportMulti } from '@/lib/export'
import { FORMATS, type ExportFormatId } from '@/lib/export/formats'
import { downloadBlob, cx, safeFileName } from '@/lib/utils'
import { Button, Icon, toast } from '@/components/ui'
import type { JobVersion, TemplateMeta } from '@/types/resume'

interface Task {
  template: TemplateMeta
  job: JobVersion | null
  key: string
}

interface Done {
  name: string
  size: number
}

export function BatchPage() {
  const data = useResumeStore((s) => s.data)
  const theme = useResumeStore((s) => s.theme)
  const order = useEffectiveOrder()
  const jobs = useResumeStore((s) => s.jobs)
  const currentTemplate = useResumeStore((s) => s.templateId)

  const [pickedTemplates, setPickedTemplates] = useState<Set<string>>(
    () => new Set([currentTemplate, TEMPLATES[1]?.meta.id, TEMPLATES[2]?.meta.id].filter(Boolean) as string[]),
  )
  const [pickedJobs, setPickedJobs] = useState<Set<string>>(
    () => new Set(jobs.filter((j) => j.enabled).map((j) => j.id)),
  )
  const [format, setFormat] = useState<ExportFormatId>('pdf-file')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0, label: '' })
  const [done, setDone] = useState<Done[]>([])

  const jobList = useMemo(() => {
    const picked = jobs.filter((j) => pickedJobs.has(j.id))
    return picked.length ? picked : [null]
  }, [jobs, pickedJobs])

  const tasks: Task[] = useMemo(
    () =>
      TEMPLATES.filter((t) => pickedTemplates.has(t.meta.id)).flatMap((t) =>
        jobList.map((j) => ({ template: t.meta, job: j, key: `${t.meta.id}:${j?.id ?? 'general'}` })),
      ),
    [pickedTemplates, jobList],
  )

  const toggle = (set: Set<string>, id: string, apply: (s: Set<string>) => void) => {
    const next = new Set(set)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    apply(next)
  }

  const run = async () => {
    if (!tasks.length) {
      toast.err('至少选择一套模板')
      return
    }
    setRunning(true)
    setDone([])
    setProgress({ done: 0, total: tasks.length, label: '' })
    const builder = new ZipBuilder()
    const finished: Done[] = []

    try {
      for (let i = 0; i < tasks.length; i += 1) {
        const task = tasks[i]
        const label = `${task.template.name}${task.job ? ` · ${task.job.name}` : ' · 通用'}`
        setProgress({ done: i, total: tasks.length, label })
        await new Promise((r) => setTimeout(r, 16))

        const files = await runExportMulti(format, {
          data,
          theme,
          sectionOrder: order,
          job: task.job,
          meta: task.template,
          templateId: task.template.id,
        })
        for (const f of files) {
          builder.add({ name: f.filename, blob: f.blob })
          finished.push({ name: f.filename, size: f.blob.size })
        }
        setDone([...finished])
        setProgress({ done: i + 1, total: tasks.length, label })
      }

      const zip = await builder.generate()
      const stamp = new Date().toISOString().slice(0, 10)
      const spec = FORMATS.find((f) => f.id === format)
      downloadBlob(zip, `${safeFileName(data.basics.name || '未命名')}_简历合集_${stamp}.zip`)
      toast.ok(`已打包 ${finished.length} 个 ${spec?.ext.toUpperCase() ?? ''} 文件`)
    } catch (e) {
      toast.err(`生成失败：${(e as Error).message}`)
    } finally {
      setRunning(false)
    }
  }

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0
  const totalMb = done.reduce((a, b) => a + b.size, 0) / 1024 / 1024

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      <div className="mb-4">
        <h1 className="text-[17px] font-semibold text-slate-900">批量生成</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
          任务矩阵 = 模板 × 岗位版本。一次渲染全部组合，打包成 zip 下载，文件名按「姓名_岗位_模板名.pdf」自动命名。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* 模板 */}
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-slate-800">
                1. 选择模板
                <span className="ml-1.5 font-normal text-slate-400">已选 {pickedTemplates.size}</span>
              </h2>
              <div className="flex gap-1">
                <button
                  onClick={() => setPickedTemplates(new Set(TEMPLATES.map((t) => t.meta.id)))}
                  className="rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100"
                >
                  全选
                </button>
                <button
                  onClick={() => setPickedTemplates(new Set())}
                  className="rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100"
                >
                  清空
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TEMPLATES.map((t) => {
                const on = pickedTemplates.has(t.meta.id)
                return (
                  <button
                    key={t.meta.id}
                    onClick={() => toggle(pickedTemplates, t.meta.id, setPickedTemplates)}
                    className={cx(
                      'flex items-start gap-2 rounded-lg border p-2.5 text-left transition-colors',
                      on ? 'border-accent/60 bg-accent-soft/40' : 'border-slate-200 hover:border-slate-300',
                    )}
                  >
                    <span
                      className={cx(
                        'mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded border',
                        on ? 'border-accent bg-accent text-white' : 'border-slate-300 text-transparent',
                      )}
                    >
                      <Icon name="check" className="h-2.5 w-2.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-medium text-slate-800">{t.meta.name}</span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-slate-400">{t.meta.fit}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-[13px] font-semibold text-slate-800">
              2. 选择导出格式
              <span className="ml-1.5 font-normal text-slate-400">与单份导出共用同一套格式</span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {FORMATS.filter((f) => f.batch).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  className={cx(
                    'rounded-lg border px-2.5 py-1.5 text-left transition-colors',
                    format === f.id
                      ? 'border-accent/60 bg-accent-soft/50'
                      : 'border-slate-200 hover:border-slate-300',
                  )}
                >
                  <span className="block text-[12px] font-medium text-slate-800">{f.short}</span>
                  <span className="block text-[10px] text-slate-400">.{f.ext}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-slate-400">
              {FORMATS.find((f) => f.id === format)?.tagline}
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-[13px] font-semibold text-slate-800">
              3. 选择岗位版本
              <span className="ml-1.5 font-normal text-slate-400">
                未选则按「通用」版本生成
              </span>
            </h2>
            {jobs.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-500">
                还没有岗位版本。到「岗位版本」里粘贴一份 JD，就能一次性产出针对不同岗位的多套简历。
              </p>
            ) : (
              <div className="space-y-1.5">
                {jobs.map((j) => {
                  const on = pickedJobs.has(j.id)
                  return (
                    <button
                      key={j.id}
                      onClick={() => toggle(pickedJobs, j.id, setPickedJobs)}
                      className={cx(
                        'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
                        on ? 'border-accent/60 bg-accent-soft/40' : 'border-slate-200 hover:border-slate-300',
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-4 w-4 flex-none items-center justify-center rounded border',
                          on ? 'border-accent bg-accent text-white' : 'border-slate-300 text-transparent',
                        )}
                      >
                        <Icon name="check" className="h-2.5 w-2.5" />
                      </span>
                      <span className="flex-1 truncate text-[12.5px] text-slate-800">{j.name}</span>
                      <span className="font-mono text-[10.5px] text-slate-400">
                        {j.matched.length}/{j.keywords.length}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* 汇总 */}
        <aside className="lg:sticky lg:top-[70px] lg:self-start">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-[13px] font-semibold text-slate-800">4. 生成</h3>
            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] text-slate-500">任务数</span>
                <span className="font-mono text-[18px] font-semibold text-slate-900">{tasks.length}</span>
              </div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
                {pickedTemplates.size} 套模板 × {jobList.length} 个版本
              </p>
              <div className="mt-2 max-h-28 space-y-0.5 overflow-auto">
                {tasks.slice(0, 8).map((t) => (
                  <p key={t.key} className="truncate text-[10.5px] text-slate-500">
                    · {t.template.name}
                    {t.job ? ` · ${t.job.name}` : ' · 通用'}
                  </p>
                ))}
                {tasks.length > 8 && <p className="text-[10.5px] text-slate-400">… 还有 {tasks.length - 8} 份</p>}
              </div>
            </div>

            {running && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[10.5px] text-slate-500">
                  <span className="truncate">{progress.label || '准备中…'}</span>
                  <span className="font-mono tabular-nums">{pct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              icon="zip"
              className="mt-3 w-full"
              onClick={run}
              disabled={running || tasks.length === 0}
              loading={running}
            >
              {running ? '生成中…' : `生成 ${tasks.length} 份并打包`}
            </Button>

            {done.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-2.5">
                <p className="mb-1 text-[10.5px] text-slate-400">
                  已完成 {done.length} 份 · {totalMb.toFixed(1)} MB
                </p>
                <div className="max-h-40 space-y-1 overflow-auto">
                  {done.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5 text-[10.5px] text-slate-600">
                      <Icon name="check" className="h-2.5 w-2.5 flex-none text-emerald-600" />
                      <span className="truncate">{d.name}</span>
                      <span className="ml-auto flex-none font-mono text-slate-400">
                        {Math.round(d.size / 1024)}K
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
              全部在本机渲染，不占用服务器。批量数量较多时请保持页面在前台，避免浏览器挂起标签页导致中断。
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
