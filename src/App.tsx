import { useEffect, useState } from 'react'
import { useResumeStore, type ViewKey } from '@/store/useResumeStore'
import { EditorPage } from '@/pages/EditorPage'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { JobsPage } from '@/pages/JobsPage'
import { BatchPage } from '@/pages/BatchPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ExportCenter } from '@/components/ExportCenter'
import { ThemeDrawer } from '@/components/PreviewPane'
import { AiDrawer } from '@/components/AiDrawer'
import { Button, Icon, Toaster } from '@/components/ui'
import { useAiStore } from '@/store/useAiStore'
import { cx } from '@/lib/utils'

const NAV: Array<{ key: ViewKey; label: string; icon: string }> = [
  { key: 'editor', label: '编辑资料', icon: 'file' },
  { key: 'templates', label: '模板库', icon: 'layout' },
  { key: 'jobs', label: '岗位版本', icon: 'target' },
  { key: 'batch', label: '批量导出', icon: 'zip' },
  { key: 'settings', label: '设置', icon: 'settings' },
]

export default function App() {
  const hydrated = useResumeStore((s) => s.hydrated)
  const view = useResumeStore((s) => s.view)
  const setView = useResumeStore((s) => s.setView)
  const savedAt = useResumeStore((s) => s.savedAt)
  const saving = useResumeStore((s) => s.saving)
  const jobsCount = useResumeStore((s) => s.jobs.length)
  const aiKey = useAiStore((s) => s.key)

  const [exportOpen, setExportOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form')

  // hash 路由：GitHub Pages 上没有服务端，用 #/view 既能刷新不 404，也能分享链接
  useEffect(() => {
    const readHash = (): ViewKey | null => {
      const v = location.hash.replace(/^#\/?/, '')
      return NAV.some((n) => n.key === v) ? (v as ViewKey) : null
    }
    const onHash = () => {
      const v = readHash()
      if (v && v !== useResumeStore.getState().view) setView(v)
    }
    if (!readHash()) history.replaceState(null, '', `#/${useResumeStore.getState().view}`)
    else onHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [setView])

  useEffect(() => {
    if (location.hash !== `#/${view}`) history.replaceState(null, '', `#/${view}`)
  }, [view])

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="flex items-center gap-2 text-[12px] text-slate-400">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          正在读取本地资料…
        </div>
      </div>
    )
  }

  const content =
    view === 'editor' ? (
      <EditorPage
        onExport={() => setExportOpen(true)}
        onThemeOpen={() => setThemeOpen(true)}
        onAiOpen={() => setAiOpen(true)}
        mobilePane={mobilePane}
        setMobilePane={setMobilePane}
      />
    ) : view === 'templates' ? (
      <TemplatesPage onUse={() => setView('editor')} />
    ) : view === 'jobs' ? (
      <JobsPage />
    ) : view === 'batch' ? (
      <BatchPage />
    ) : (
      <SettingsPage />
    )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-[52px] flex-none items-center gap-3 border-b border-slate-200 bg-white px-3">
        <button onClick={() => setView('editor')} className="flex flex-none items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white shadow-sm">
            <Icon name="file" className="h-4 w-4" />
          </span>
          <span className="hidden text-[14px] font-semibold tracking-tight text-slate-900 sm:block">
            简历分身
          </span>
          <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-medium text-slate-500 md:block">
            开源
          </span>
        </button>

        <nav className="hidden min-w-0 flex-1 items-center gap-0.5 md:flex">
          {NAV.map((n) => (
            <button
              key={n.key}
              onClick={() => setView(n.key)}
              className={cx(
                'relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors',
                view === n.key
                  ? 'bg-slate-100 font-medium text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700',
              )}
            >
              <Icon name={n.icon} className="h-3.5 w-3.5" />
              {n.label}
              {n.key === 'jobs' && jobsCount > 0 && (
                <span className="rounded bg-accent-soft px-1 text-[9.5px] font-medium text-accent-deep">
                  {jobsCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex flex-none items-center gap-2">
          <span className="hidden items-center gap-1.5 text-[10.5px] text-slate-400 lg:flex">
            <span
              className={cx(
                'h-1.5 w-1.5 rounded-full',
                saving ? 'animate-pulse bg-amber-400' : 'bg-emerald-500',
              )}
            />
            {saving
              ? '保存中…'
              : savedAt
                ? `已保存 ${new Date(savedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`
                : '本地自动保存'}
          </span>
          {aiKey ? (
            <span
              className="hidden items-center gap-1 rounded-md bg-amber-50 px-1.5 py-1 text-[10px] font-medium text-amber-700 xl:flex"
              title="已配置自带 Key：点击「用 AI 重新分析」时会把简历文本发送给 AI 服务商"
            >
              <Icon name="alert" className="h-2.5 w-2.5" />
              AI 已启用
            </span>
          ) : (
            <span className="hidden items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-1 text-[10px] font-medium text-emerald-700 xl:flex">
              <Icon name="check" className="h-2.5 w-2.5" />
              仅存本地
            </span>
          )}
          <Button size="sm" variant="ghost" icon="sparkles" onClick={() => setAiOpen(true)} className="hidden sm:inline-flex">
            写作助手
          </Button>
          <Button size="sm" variant="primary" icon="download" onClick={() => setExportOpen(true)}>
            导出 PDF
          </Button>
        </div>
      </header>

      {/* 移动端导航 */}
      <nav className="flex flex-none items-center gap-0.5 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 md:hidden">
        {NAV.map((n) => (
          <button
            key={n.key}
            onClick={() => setView(n.key)}
            className={cx(
              'flex flex-none items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px]',
              view === n.key ? 'bg-slate-900 text-white' : 'text-slate-500',
            )}
          >
            <Icon name={n.icon} className="h-3 w-3" />
            {n.label}
          </button>
        ))}
      </nav>

      <main className="min-h-0 flex-1 overflow-hidden">
        <div className={cx('h-full', view === 'editor' ? '' : 'overflow-y-auto')}>{content}</div>
      </main>

      <ExportCenter
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        onOpenBatch={() => setView('batch')}
      />
      <ThemeDrawer open={themeOpen} onClose={() => setThemeOpen(false)} />
      <AiDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
      <Toaster />
    </div>
  )
}
