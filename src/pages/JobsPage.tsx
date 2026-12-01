import { useMemo, useState } from 'react'
import { useResumeStore } from '@/store/useResumeStore'
import { createJobVersion, extractKeywords, recalcJob } from '@/lib/jd'
import type { JobVersion } from '@/types/resume'
import { Button, Empty, Field, Icon, TextArea, TextInput, toast } from '@/components/ui'
import { cx } from '@/lib/utils'

const SAMPLE_JD = `岗位职责
1. 负责交易链路核心服务的架构设计与开发，保障高并发场景下的稳定性；
2. 参与服务拆分与性能优化，持续降低接口耗时；
3. 与数据团队协作，建设订单对账与指标看板。

任职要求
1. 熟悉 Go 或 Java，具备 3 年以上后端开发经验；
2. 熟悉 MySQL、Redis、Kafka，了解微服务与分布式事务；
3. 有高并发、性能优化实践经验者优先；
4. 具备良好的沟通协作能力，能推动跨团队项目落地。`

export function JobsPage() {
  const data = useResumeStore((s) => s.data)
  const jobs = useResumeStore((s) => s.jobs)
  const activeJobId = useResumeStore((s) => s.activeJobId)
  const addJob = useResumeStore((s) => s.addJob)
  const updateJob = useResumeStore((s) => s.updateJob)
  const removeJob = useResumeStore((s) => s.removeJob)
  const setActiveJob = useResumeStore((s) => s.setActiveJob)

  const [name, setName] = useState('')
  const [jd, setJd] = useState('')
  const [selected, setSelected] = useState<string | null>(activeJobId)

  const preview = useMemo(() => extractKeywords(jd, 14), [jd])
  const current = jobs.find((j) => j.id === selected) ?? null

  const handleCreate = () => {
    if (!jd.trim()) {
      toast.err('请先粘贴岗位描述')
      return
    }
    const job = createJobVersion(name || '未命名岗位', jd, data)
    addJob(job)
    setSelected(job.id)
    setName('')
    setJd('')
    toast.ok(`已生成岗位版本「${job.name}」，覆盖 ${job.matched.length}/${job.keywords.length} 个关键词`)
  }

  const refresh = (id: string) => {
    const j = jobs.find((x) => x.id === id)
    if (!j) return
    updateJob(id, recalcJob(j, data))
    toast.ok('已按当前资料重新计算匹配度')
  }

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      {/* 左：新建 + 列表 */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-800">
            <Icon name="target" className="h-4 w-4 text-accent" />
            新建岗位版本
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            粘贴目标岗位的 JD。系统会抽取关键词，算出你这份资料的覆盖情况，并在导出时把相关条目排到前面。
          </p>

          <div className="mt-3 space-y-2.5">
            <Field label="版本名（用于文件名）">
              <TextInput placeholder="如：字节-后端开发" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="岗位描述（JD）" hint={`${jd.length} 字`}>
              <TextArea
                rows={9}
                placeholder="把招聘网站上的岗位职责与任职要求整段粘贴进来…"
                value={jd}
                onChange={(e) => setJd(e.target.value)}
              />
            </Field>

            {preview.length > 0 && (
              <div>
                <p className="mb-1 text-[11px] font-medium text-slate-500">识别到的关键词</p>
                <div className="flex flex-wrap gap-1">
                  {preview.map((k) => (
                    <span key={k} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-slate-600">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button variant="primary" size="md" icon="sparkles" onClick={handleCreate} className="flex-1">
                分析并生成版本
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setJd(SAMPLE_JD)}>
                填入示例
              </Button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <h3 className="text-[12.5px] font-semibold text-slate-800">已保存的版本</h3>
            <span className="text-[11px] text-slate-400">{jobs.length} 个</span>
          </div>
          {jobs.length === 0 ? (
            <div className="px-4 py-6">
              <Empty icon="target" title="还没有岗位版本" hint="粘贴一份 JD，就能为同一份资料生成针对性的投递版本。" />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <li
                  key={j.id}
                  className={cx(
                    'flex cursor-pointer items-center gap-2 px-3 py-2.5 transition-colors hover:bg-slate-50',
                    selected === j.id && 'bg-accent-soft/40',
                  )}
                  onClick={() => setSelected(j.id)}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setActiveJob(activeJobId === j.id ? null : j.id)
                    }}
                    title={activeJobId === j.id ? '取消预览应用' : '预览时应用该版本'}
                    className={cx(
                      'flex h-4 w-4 flex-none items-center justify-center rounded-full border',
                      activeJobId === j.id
                        ? 'border-accent bg-accent text-white'
                        : 'border-slate-300 text-transparent hover:border-slate-400',
                    )}
                  >
                    <Icon name="check" className="h-2.5 w-2.5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-slate-800">{j.name}</p>
                    <p className="text-[10.5px] text-slate-400">
                      {j.keywords.length} 个关键词 · 命中 {j.matched.length}
                    </p>
                  </div>
                  <CoveragePill job={j} />
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeJob(j.id)
                      if (selected === j.id) setSelected(null)
                    }}
                    className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                    title="删除"
                  >
                    <Icon name="trash" className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 右：详情 */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {!current ? (
          <div className="flex h-full min-h-[380px] items-center justify-center p-6">
            <Empty
              icon="target"
              title="选择一个岗位版本查看匹配分析"
              hint="分析结果会告诉你：JD 里哪些要求已被覆盖、哪些还是空白，以及导出时会怎么重排。"
            />
          </div>
        ) : (
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[15px] font-semibold text-slate-900">{current.name}</h2>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  创建于 {new Date(current.createdAt).toLocaleString('zh-CN', { hour12: false })}
                </p>
              </div>
              <div className="flex flex-none items-center gap-1.5">
                <Button size="sm" icon="refresh" onClick={() => refresh(current.id)}>
                  重算
                </Button>
                <Button
                  size="sm"
                  variant={activeJobId === current.id ? 'primary' : 'secondary'}
                  icon="eye"
                  onClick={() => setActiveJob(activeJobId === current.id ? null : current.id)}
                >
                  {activeJobId === current.id ? '预览中' : '应用到预览'}
                </Button>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-medium text-slate-500">关键词覆盖率</span>
                <span className="ml-auto font-mono text-[19px] font-semibold leading-none text-slate-900">
                  {current.matched.length}
                  <span className="text-[13px] font-normal text-slate-400">/{current.keywords.length}</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={cx(
                    'h-full rounded-full transition-all',
                    current.coverage >= 0.7
                      ? 'bg-emerald-500'
                      : current.coverage >= 0.45
                        ? 'bg-amber-500'
                        : 'bg-rose-500',
                  )}
                  style={{ width: `${Math.max(3, Math.round(current.coverage * 100))}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                这是「JD 关键词里，简历中能找到对应证据的比例」，不是对你能力的评分。
                {current.missing.length > 0
                  ? '未覆盖只说明简历里还没写，如果确实做过，建议补上。'
                  : '全部关键词都能在简历里找到对应内容。'}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <Icon name="check" className="h-3 w-3" />
                  已覆盖（{current.matched.length}）
                </p>
                <div className="flex flex-wrap gap-1">
                  {current.matched.length ? (
                    current.matched.map((k) => (
                      <span key={k} className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] text-emerald-700">
                        {k}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400">暂无</span>
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-amber-700">
                  <Icon name="alert" className="h-3 w-3" />
                  未覆盖（{current.missing.length}）
                </p>
                <div className="flex flex-wrap gap-1">
                  {current.missing.length ? (
                    current.missing.map((k) => (
                      <span key={k} className="rounded bg-amber-50 px-1.5 py-0.5 text-[10.5px] text-amber-700">
                        {k}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400">全部覆盖</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-600">导出该版本时会发生什么</p>
              <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-500">
                <li>· 每段经历与项目里的要点，会按与关键词的相关度重新排序（原始顺序不会丢失）</li>
                <li>· 技能分组会按命中数量排序，相关技能更靠前</li>
                <li>· 文件命名为「姓名_版本名_模板名.pdf」</li>
              </ul>
            </div>

            <details className="mt-3 rounded-lg border border-slate-200">
              <summary className="cursor-pointer px-3 py-2 text-[11.5px] font-medium text-slate-600">
                查看原始 JD
              </summary>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-slate-100 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
                {current.jd}
              </pre>
            </details>
          </div>
        )}
      </div>
    </div>
  )
}

function CoveragePill({ job }: { job: JobVersion }) {
  const ratio = job.coverage
  return (
    <span
      className={cx(
        'flex-none rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums',
        ratio >= 0.7
          ? 'bg-emerald-50 text-emerald-700'
          : ratio >= 0.45
            ? 'bg-amber-50 text-amber-700'
            : 'bg-rose-50 text-rose-600',
      )}
      title="JD 关键词中，简历里有对应证据的数量"
    >
      {job.matched.length}/{job.keywords.length}
    </span>
  )
}
