import { useEffect, useMemo, useState } from 'react'
import { useResumeStore } from '@/store/useResumeStore'
import {
  checkAiStatus,
  directSuggest,
  localCompressSuggestions,
  localJdSuggestions,
  localPolishBullets,
  remoteSuggest,
  type AiStatus,
  type Suggestion,
} from '@/lib/ai'
import { useAiStore } from '@/store/useAiStore'
import { checkResume } from '@/lib/health'
import { Button, Icon, Segmented, toast } from '@/components/ui'
import { cx } from '@/lib/utils'

type Tab = 'polish' | 'jd' | 'compress' | 'check'

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'polish', label: '表达润色' },
  { value: 'jd', label: '岗位匹配' },
  { value: 'compress', label: '篇幅压缩' },
  { value: 'check', label: '简历体检' },
]

export function AiDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useResumeStore((s) => s.data)
  const jobs = useResumeStore((s) => s.jobs)
  const activeJobId = useResumeStore((s) => s.activeJobId)
  const updateBullet = useResumeStore((s) => s.updateBullet)
  const layoutInfo = useResumeStore((s) => s.layoutInfo)

  const [tab, setTab] = useState<Tab>('polish')
  const [status, setStatus] = useState<AiStatus | null>(null)
  const apiKey = useAiStore((s) => s.key)
  const model = useAiStore((s) => s.model)
  const canAi = !!apiKey || !!status?.available
  const [remoteList, setRemoteList] = useState<Suggestion[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  const job = jobs.find((j) => j.id === activeJobId) ?? null

  useEffect(() => {
    if (!open) return
    let alive = true
    checkAiStatus().then((s) => alive && setStatus(s))
    return () => {
      alive = false
    }
  }, [open])

  const healthItems = useMemo(() => checkResume(data, layoutInfo.pages), [data, layoutInfo.pages])

  const localList = useMemo(() => {
    if (tab === 'polish') return localPolishBullets(data)
    if (tab === 'jd') return job ? localJdSuggestions(data, job) : []
    return localCompressSuggestions(data, layoutInfo.pages, job)
  }, [tab, data, job, layoutInfo.pages])

  const list = (remoteList ?? localList).filter((s) => !dismissed.has(s.id))

  const apply = (s: Suggestion) => {
    if (!s.target || !s.after) {
      toast.info('这条需要你先补充信息，不能自动应用')
      return
    }
    updateBullet(s.target.parent, s.target.parentId, s.target.bulletId, { text: s.after })
    setDismissed((prev) => new Set(prev).add(s.id))
    toast.ok('已应用修改')
  }

  const runRemote = async () => {
    if (!canAi || tab === 'check') return
    setLoading(true)
    try {
      const bulletPayload = [
        ...data.experience.flatMap((e) =>
          e.bullets
            .filter((b) => b.text.trim())
            .map((b) => ({ text: b.text, tags: b.tags, parent: 'experience', parentId: e.id, bulletId: b.id })),
        ),
        ...data.projects.flatMap((p) =>
          p.bullets
            .filter((b) => b.text.trim())
            .map((b) => ({ text: b.text, tags: b.tags, parent: 'projects', parentId: p.id, bulletId: b.id })),
        ),
      ]
      const payload =
        tab === 'polish'
          ? { bullets: bulletPayload }
          : tab === 'jd'
            ? { jd: job?.jd ?? '', resume: data }
            : { resume: data, pages: layoutInfo.pages }
      const action = tab === 'jd' ? 'jd' : tab === 'compress' ? 'compress' : 'polish'
      const result = apiKey
        ? await directSuggest(action, payload as Record<string, unknown>, apiKey, model)
        : await remoteSuggest(action, payload as Record<string, unknown>)
      setRemoteList(result)
      toast.ok(`AI 返回 ${result.length} 条建议`)
    } catch (e) {
      toast.err((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <>
      <div className="fixed inset-0 z-40 bg-slate-900/20" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[420px] animate-fade-up flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex flex-none items-center gap-2 border-b border-slate-100 px-4 py-3">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-accent-deep">
            <Icon name="sparkles" className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[13.5px] font-semibold text-slate-800">写作助手</h2>
            <p className="text-[10.5px] text-slate-400">
              {apiKey
                ? `自带 Key · ${model}`
                : status?.available
                  ? `已连接 ${status.model ?? 'AI 服务'}`
                  : '本地规则引擎 · 不联网'}
            </p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-none border-b border-slate-100 px-4 py-2">
          <Segmented value={tab} onChange={setTab} options={TABS} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
            <p className="text-[10.5px] leading-relaxed text-slate-500">
              <b className="text-slate-700">只改表达，不改事实。</b>
              助手不会替你编造经历、数字或成果；缺少量化结果时，它只会提醒你补充。
              所有修改都以建议形式出现，逐条确认后才写入。
            </p>
          </div>

          {tab === 'check' && (
            <div className="space-y-2">
              {healthItems.map((h) => (
                <article
                  key={h.id}
                  className={cx(
                    'rounded-lg border p-2.5',
                    h.level === 'error' && 'border-rose-200 bg-rose-50/40',
                    h.level === 'warn' && 'border-amber-200 bg-amber-50/40',
                    h.level === 'ok' && 'border-slate-200',
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cx(
                        'flex h-4 w-4 flex-none items-center justify-center rounded-full text-white',
                        h.level === 'error' && 'bg-rose-500',
                        h.level === 'warn' && 'bg-amber-500',
                        h.level === 'ok' && 'bg-emerald-500',
                      )}
                    >
                      <Icon name={h.level === 'ok' ? 'check' : 'alert'} className="h-2.5 w-2.5" />
                    </span>
                    <h3 className="text-[12px] font-medium text-slate-800">{h.title}</h3>
                  </div>
                  <p className="mt-1 pl-5.5 text-[10.5px] leading-relaxed text-slate-500">{h.detail}</p>
                </article>
              ))}
            </div>
          )}

          {tab === 'jd' && !job && (
            <div className="rounded-lg bg-amber-50 p-3 text-[11.5px] leading-relaxed text-amber-800">
              还没有选中的岗位版本。先到「岗位版本」粘贴一份 JD 并应用，这里才能做匹配分析。
            </div>
          )}

          {tab !== 'check' && (tab !== 'jd' || job) ? (
            <div className="space-y-2">
              {list.length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center">
                  <p className="text-[12px] font-medium text-slate-600">没有发现需要修改的地方</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {tab === 'compress'
                      ? `当前 ${layoutInfo.pages} 页，篇幅正常`
                      : '条目结构已经比较规范，继续保持'}
                  </p>
                </div>
              )}
              {list.map((s) => (
                <article key={s.id} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="flex items-center gap-1.5">
                    <KindBadge kind={s.kind} />
                    <h3 className="text-[12px] font-medium text-slate-800">{s.title}</h3>
                  </div>
                  {s.before && (
                    <p className="mt-1.5 rounded bg-slate-50 px-2 py-1 text-[11px] leading-relaxed text-slate-500 line-through decoration-slate-300">
                      {s.before}
                    </p>
                  )}
                  {s.after && (
                    <p className="mt-1 rounded bg-emerald-50/70 px-2 py-1 text-[11px] leading-relaxed text-emerald-900">
                      {s.after}
                    </p>
                  )}
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">{s.reason}</p>
                  <div className="mt-2 flex gap-1.5">
                    {s.after && (
                      <Button size="sm" variant="primary" icon="check" onClick={() => apply(s)}>
                        应用
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDismissed((prev) => new Set(prev).add(s.id))}
                    >
                      忽略
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>

        <footer className={cx('flex-none border-t border-slate-100 px-4 py-2.5', tab === 'check' && 'hidden')}>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={canAi ? 'secondary' : 'ghost'}
              icon="sparkles"
              loading={loading}
              disabled={!canAi || loading}
              onClick={runRemote}
              className="flex-1"
            >
              {canAi ? '用 AI 重新分析' : 'AI 未配置 · 使用本地规则'}
            </Button>
            {remoteList && (
              <Button size="sm" variant="ghost" onClick={() => setRemoteList(null)}>
                回到本地
              </Button>
            )}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
            {apiKey
              ? '点击后会把简历文本直接发送给 Anthropic（用你自己的 Key），费用由你承担。'
              : status?.available
                ? '点击后会把简历文本发送到你自己部署的转发服务处理，请确认无误再继续。'
                : '当前使用完全不联网的本地规则；要用 AI 请在「设置」里填自己的 API Key。'}
          </p>
        </footer>
      </aside>
    </>
  )
}

function KindBadge({ kind }: { kind: Suggestion['kind'] }) {
  const map = {
    polish: ['表达', 'bg-sky-50 text-sky-700'],
    metric: ['量化', 'bg-violet-50 text-violet-700'],
    compress: ['篇幅', 'bg-amber-50 text-amber-700'],
    jd: ['匹配', 'bg-emerald-50 text-emerald-700'],
  } as const
  const [label, cls] = map[kind]
  return <span className={cx('rounded px-1 py-0.5 text-[9.5px] font-medium', cls)}>{label}</span>
}
