import { useMemo, useState } from 'react'
import { useEffectiveOrder, useResumeStore } from '@/store/useResumeStore'
import { getTemplate } from '@/templates/registry'
import { renderTemplatePages } from '@/lib/render'
import { printNodes } from '@/lib/print'
import { FORMATS, type ExportFormatId } from '@/lib/export/formats'
import { dataFileName, exportFileName, runExport } from '@/lib/export'
import { downloadBlob } from '@/lib/utils'
import { DEFAULT_DOCX_OPTIONS, type DocxOptions } from '@/lib/export/options'
import { Button, Icon, Modal, Segmented, Switch, toast } from '@/components/ui'
import { cx } from '@/lib/utils'

const CATEGORY_LABEL: Record<string, string> = {
  document: '文档',
  text: '纯文本',
  image: '图片',
  data: '数据',
}

const FORMAT_ICON: Record<ExportFormatId, string> = {
  'pdf-print': 'print',
  'pdf-file': 'file',
  docx: 'file',
  html: 'grid',
  png: 'eye',
  md: 'copy',
  txt: 'copy',
  json: 'save',
}

export function ExportCenter({
  open,
  onClose,
  onOpenBatch,
}: {
  open: boolean
  onClose: () => void
  onOpenBatch: () => void
}) {
  const data = useResumeStore((s) => s.data)
  const theme = useResumeStore((s) => s.theme)
  const templateId = useResumeStore((s) => s.templateId)
  const activeJobId = useResumeStore((s) => s.activeJobId)
  const jobs = useResumeStore((s) => s.jobs)
  const order = useEffectiveOrder()

  const [picked, setPicked] = useState<ExportFormatId>('pdf-print')
  const [busy, setBusy] = useState(false)
  const [docxOpt, setDocxOpt] = useState<DocxOptions>(DEFAULT_DOCX_OPTIONS)

  const { meta } = getTemplate(templateId)
  const job = jobs.find((j) => j.id === activeJobId) ?? null
  const spec = FORMATS.find((f) => f.id === picked)!

  const ctx = useMemo(
    () => ({ data, theme, sectionOrder: order, job, meta, templateId, docxOptions: docxOpt }),
    [data, theme, order, job, meta, templateId, docxOpt],
  )

  const filename =
    picked === 'json' ? dataFileName(ctx, 'json') : picked === 'png' ? exportFileName(ctx, 'png') : exportFileName(ctx, spec.ext)

  const grouped = useMemo(() => {
    const map = new Map<string, typeof FORMATS>()
    for (const f of FORMATS) {
      if (!map.has(f.category)) map.set(f.category, [])
      map.get(f.category)!.push(f)
    }
    return [...map.entries()]
  }, [])

  const doExport = async () => {
    setBusy(true)
    try {
      if (picked === 'pdf-print') {
        const { pages, dispose } = await renderTemplatePages({
          data,
          theme,
          sectionOrder: order,
          job,
          templateId,
        })
        try {
          await printNodes(pages, filename)
          toast.info('已打开打印窗口，在「目标打印机」里选择「另存为 PDF」即可')
          onClose()
        } finally {
          dispose()
        }
        return
      }

      const res = await runExport(picked, ctx)
      if (res.kind !== 'blob') return
      downloadBlob(res.blob, res.filename)
      toast.ok(res.note ? `已下载 ${res.filename}｜${res.note}` : `已下载 ${res.filename}`)
      onClose()
    } catch (e) {
      toast.err(`导出失败：${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="导出中心" width="max-w-3xl" footer={null}>
      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5">
        <Icon name="file" className="mt-0.5 h-4 w-4 flex-none text-slate-400" />
        <div className="min-w-0">
          <p className="break-all font-mono text-[12px] text-slate-800">{filename}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            模板：{meta.name} · 岗位版本：{job?.name ?? '通用'} · 内容仍然是同一份资料
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[190px_minmax(0,1fr)]">
        {/* 格式清单 */}
        <div className="space-y-2.5">
          {grouped.map(([cat, list]) => (
            <div key={cat}>
              <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {CATEGORY_LABEL[cat] ?? cat}
              </p>
              <div className="space-y-0.5">
                {list.map((f) => {
                  const on = f.id === picked
                  return (
                    <button
                      key={f.id}
                      onClick={() => setPicked(f.id)}
                      className={cx(
                        'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors',
                        on ? 'bg-accent-soft text-accent-deep' : 'text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      <Icon name={FORMAT_ICON[f.id]} className="h-3.5 w-3.5 flex-none opacity-70" />
                      <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{f.short}</span>
                      {f.recommended && (
                        <span className="flex-none rounded bg-emerald-50 px-1 py-0.5 text-[9px] font-medium text-emerald-700">
                          推荐
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 格式详情 */}
        <div className="rounded-lg border border-slate-200 p-3.5">
          <div className="flex items-start gap-2">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Icon name={FORMAT_ICON[spec.id]} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-semibold text-slate-900">{spec.name}</h3>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{spec.tagline}</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1 flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700">
                <Icon name="check" className="h-3 w-3" />
                保留
              </p>
              <ul className="space-y-1">
                {spec.keeps.map((k) => (
                  <li key={k} className="flex gap-1.5 text-[11px] leading-relaxed text-slate-600">
                    <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-emerald-500" />
                    {k}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1 flex items-center gap-1 text-[10.5px] font-semibold text-amber-700">
                <Icon name="alert" className="h-3 w-3" />
                取舍
              </p>
              <ul className="space-y-1">
                {spec.limits.map((k) => (
                  <li key={k} className="flex gap-1.5 text-[11px] leading-relaxed text-slate-500">
                    <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-amber-400" />
                    {k}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {picked === 'docx' && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
              <p className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-600">
                <Icon name="settings" className="h-3 w-3 text-slate-400" />
                排版选项
                <span className="font-normal text-slate-400">改动立即影响导出结果</span>
              </p>

              <div className="mt-2 flex flex-wrap items-start gap-x-6 gap-y-2.5">
                {meta.layout !== 'single' && (
                  <div>
                    <p className="mb-1 text-[10.5px] text-slate-500">版式</p>
                    <Segmented
                      value={docxOpt.layout}
                      onChange={(v) => setDocxOpt({ ...docxOpt, layout: v })}
                      options={[
                        { value: 'template', label: '保留侧栏' },
                        { value: 'single', label: '单栏（ATS）' },
                      ]}
                    />
                  </div>
                )}

                {data.basics.avatar && (
                  <Switch
                    checked={docxOpt.avatar}
                    onChange={(v) => setDocxOpt({ ...docxOpt, avatar: v })}
                    label="嵌入头像"
                  />
                )}

                {(meta.header === 'band' || meta.header === 'aside') && meta.id !== 'academic' && (
                  <Switch
                    checked={docxOpt.band}
                    onChange={(v) => setDocxOpt({ ...docxOpt, band: v })}
                    label="页眉主色块"
                  />
                )}
              </div>

              <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                {docxOpt.layout === 'template' && meta.layout !== 'single'
                  ? '侧栏用无边框表格实现，跨页时两栏各自续排；部分老版 ATS 读表格会串行，投递前建议同时留一份单栏。'
                  : '单栏对招聘系统解析最稳，代价是没有侧栏与分栏视觉。'}
                {meta.id === 'creative' && docxOpt.band ? ' 该模板页眉是渐变，Word 里用主色实色近似。' : ''}
              </p>
            </div>
          )}

          <div className="mt-3.5 flex items-center gap-2 border-t border-slate-100 pt-3">
            <Button variant="primary" icon={spec.id === 'pdf-print' ? 'print' : 'download'} loading={busy} onClick={doExport}>
              {spec.id === 'pdf-print' ? '打开打印 / 另存为 PDF' : `导出 ${spec.ext.toUpperCase()}`}
            </Button>
            {spec.batch ? (
              <button
                onClick={() => {
                  onClose()
                  onOpenBatch()
                }}
                className="text-[11.5px] text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-800"
              >
                需要多份？去批量导出
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">该格式仅支持单份导出</span>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[10.5px] leading-relaxed text-slate-400">
        <Icon name="alert" className="mt-0.5 h-3 w-3 flex-none" />
        所有格式都在本机生成，简历内容不会经过任何服务器。PNG 与 PDF 图片版体积较大，追求可检索请用「PDF · 矢量」。
      </p>
    </Modal>
  )
}
