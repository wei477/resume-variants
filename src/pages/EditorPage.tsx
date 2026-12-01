import { useRef } from 'react'
import { useResumeStore } from '@/store/useResumeStore'
import { ResumeForm } from '@/components/ResumeForm'
import { PreviewPane } from '@/components/PreviewPane'
import { Button, Icon } from '@/components/ui'
import { cx } from '@/lib/utils'

export function EditorPage({
  onExport,
  onThemeOpen,
  onAiOpen,
  mobilePane,
  setMobilePane,
}: {
  onExport: () => void
  onThemeOpen: () => void
  onAiOpen: () => void
  mobilePane: 'form' | 'preview'
  setMobilePane: (p: 'form' | 'preview') => void
}) {
  const data = useResumeStore((s) => s.data)
  const loadSample = useResumeStore((s) => s.loadSample)
  const loadSampleEn = useResumeStore((s) => s.loadSampleEn)
  const scrollRef = useRef<HTMLDivElement>(null)

  const isEmpty =
    !data.basics.name.trim() &&
    !data.summary.trim() &&
    data.experience.length === 0 &&
    data.projects.length === 0 &&
    data.education.length === 0

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 移动端切换 */}
      <div className="flex flex-none items-center gap-1 border-b border-slate-200 bg-white px-3 py-1.5 lg:hidden">
        <div className="flex rounded-lg bg-slate-100 p-0.5">
          {(['form', 'preview'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setMobilePane(p)}
              className={cx(
                'rounded-[6px] px-3 py-1 text-[11.5px] font-medium transition-colors',
                mobilePane === p ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500',
              )}
            >
              {p === 'form' ? '填写资料' : '预览'}
            </button>
          ))}
        </div>
        <Button size="sm" variant="ghost" icon="sparkles" className="ml-auto" onClick={onAiOpen}>
          助手
        </Button>
        <Button size="sm" variant="primary" icon="download" onClick={onExport}>
          导出
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,404px)_minmax(0,1fr)]">
        {/* 左：表单 */}
        <div
          ref={scrollRef}
          className={cx(
            'min-h-0 overflow-y-auto border-slate-200 bg-[#fafbfc] px-3 py-3 lg:block lg:border-r',
            mobilePane === 'form' ? 'block' : 'hidden',
          )}
        >
          {isEmpty && (
            <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-accent/20 bg-accent-soft/60 p-3">
              <Icon name="sparkles" className="mt-0.5 h-4 w-4 flex-none text-accent" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-slate-800">从一份示例开始，30 秒看完全部流程</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                  载入后会填好一套虚构示例数据，你可以直接改，也可以一键清空。
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    onClick={loadSample}
                    className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                  >
                    载入中文示例
                  </button>
                  <button
                    onClick={loadSampleEn}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Load English sample
                  </button>
                </div>
              </div>
            </div>
          )}
          <ResumeForm />
        </div>

        {/* 右：预览 */}
        <div className={cx('min-h-0 lg:block', mobilePane === 'preview' ? 'block' : 'hidden')}>
          <PreviewPane
            onInfo={(info) => useResumeStore.getState().setLayoutInfo(info)}
            onExport={onExport}
            onThemeOpen={onThemeOpen}
          />
        </div>
      </div>
    </div>
  )
}
