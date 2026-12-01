import { useRef } from 'react'
import { useState } from 'react'
import { useResumeStore } from '@/store/useResumeStore'
import { AI_MODELS, useAiStore } from '@/store/useAiStore'
import { Button, Icon, toast } from '@/components/ui'
import { downloadBlob, safeFileName } from '@/lib/utils'

function Card({
  icon,
  title,
  desc,
  children,
}: {
  icon: string
  title: string
  desc?: string
  children?: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <Icon name={icon} className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold text-slate-800">{title}</h2>
          {desc && <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{desc}</p>}
        </div>
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  )
}

export function SettingsPage() {
  const data = useResumeStore((s) => s.data)
  const savedAt = useResumeStore((s) => s.savedAt)
  const saving = useResumeStore((s) => s.saving)
  const importData = useResumeStore((s) => s.importData)
  const clearAll = useResumeStore((s) => s.clearAll)
  const loadSample = useResumeStore((s) => s.loadSample)
  const loadSampleEn = useResumeStore((s) => s.loadSampleEn)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    downloadBlob(blob, `${safeFileName(data.basics.name || '我的简历')}.json`)
    toast.ok('资料已导出为 JSON')
  }

  const importJson = async (file?: File | null) => {
    if (!file) return
    try {
      const text = await file.text()
      const json = JSON.parse(text)
      importData(json)
      toast.ok('已导入，检查一下预览是否正常')
    } catch {
      toast.err('JSON 解析失败，请确认文件是从本站导出的')
    }
  }

  const bytes = new Blob([JSON.stringify(data)]).size

  return (
    <div className="mx-auto max-w-3xl space-y-3.5 px-4 py-5">
      <div>
        <h1 className="text-[17px] font-semibold text-slate-900">设置与数据</h1>
        <p className="mt-1 text-[12px] text-slate-500">你的简历数据默认只存在这台设备的浏览器里。</p>
      </div>

      <Card
        icon="save"
        title="隐私说明"
        desc="简历里有手机号、邮箱和完整履历，属于高度个人信息。"
      >
        <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-600">
          <li className="flex gap-1.5">
            <Icon name="check" className="mt-0.5 h-3 w-3 flex-none text-emerald-600" />
            所有资料只写入本机浏览器的 IndexedDB，<b>不上传任何服务器</b>，也没有账号体系。
          </li>
          <li className="flex gap-1.5">
            <Icon name="check" className="mt-0.5 h-3 w-3 flex-none text-emerald-600" />
            PDF 导出、批量打包全部在你的浏览器内完成。
          </li>
          <li className="flex gap-1.5">
            <Icon name="alert" className="mt-0.5 h-3 w-3 flex-none text-amber-600" />
            只有你点击「用 AI 重新分析」时，才会把简历文本发给你自己部署的转发服务；不点就不会有任何对外请求。
          </li>
          <li className="flex gap-1.5">
            <Icon name="alert" className="mt-0.5 h-3 w-3 flex-none text-amber-600" />
            清除浏览器数据、换设备或无痕模式都会导致资料丢失，重要内容请导出 JSON 备份。
          </li>
        </ul>
      </Card>

      <Card
        icon="upload"
        title="备份与迁移"
        desc={`当前资料约 ${(bytes / 1024).toFixed(1)} KB。导出 JSON 后可在另一台设备导入，结构完全一致。`}
      >
        <div className="flex flex-wrap gap-2">
          <Button icon="download" onClick={exportJson}>
            导出 JSON
          </Button>
          <Button icon="upload" onClick={() => fileRef.current?.click()}>
            导入 JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              importJson(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <Button variant="ghost" icon="refresh" onClick={loadSample}>
            载入示例数据
          </Button>
          <Button variant="ghost" icon="refresh" onClick={loadSampleEn}>
            Load English sample
          </Button>
          <Button
            variant="danger"
            icon="trash"
            onClick={() => {
              if (window.confirm('确定清空所有资料？该操作不可撤销，建议先导出 JSON 备份。')) {
                clearAll()
                toast.ok('已清空')
              }
            }}
          >
            清空全部
          </Button>
        </div>
        <p className="mt-2 text-[10.5px] text-slate-400">
          {saving ? '正在保存…' : savedAt ? `上次保存：${new Date(savedAt).toLocaleTimeString('zh-CN', { hour12: false })}` : '尚未保存'}
        </p>
      </Card>

      <AiKeyCard />

      <Card icon="layout" title="模板与字体" desc="为什么 PDF 里的中文不会乱码。">
        <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-600">
          <li>
            · 模板是「HTML + CSS 组件」，每个模板目录下的 <code className="rounded bg-slate-100 px-1 font-mono text-[10.5px]">meta.json</code>{' '}
            声明名称、适用岗位、是否单页、布局方式，目录被自动扫描注册。
          </li>
          <li>
            · 字体使用系统自带的黑体 / 宋体字体栈（苹方、微软雅黑、思源黑体优先）。打印通道输出矢量 PDF，由浏览器完成字体嵌入；图片通道由本机渲染，因此都不依赖网络字体，不会出现中文豆腐块。
          </li>
          <li>
            · 若要在生产环境统一视觉，建议自托管思源黑体子集并在 <code className="rounded bg-slate-100 px-1 font-mono text-[10.5px]">resume.css</code> 里加
            <code className="rounded bg-slate-100 px-1 font-mono text-[10.5px]"> @font-face</code>（详见 README 的说明）。
          </li>
        </ul>
      </Card>

      <Card icon="file" title="数据模型" desc="与开发方案第 3 节一致：一份结构化资料，模板只负责排版。">
        <pre className="max-h-64 overflow-auto rounded-lg bg-slate-900/95 p-3 font-mono text-[10.5px] leading-relaxed text-slate-200">
{`{
  "basics": { "name", "title", "phone", "email", "city", "links", "avatar" },
  "summary": "",
  "education": [{ "school", "degree", "major", "start", "end", "highlights" }],
  "experience": [{ "company", "role", "start", "end", "bullets": [{ "text", "tags" }] }],
  "projects": [{ "name", "role", "stack", "start", "end", "bullets", "link" }],
  "skills": [{ "group", "items" }],
  "awards": [], "certificates": [],
  "meta": { "language": "zh", "tags": [] }
}`}
        </pre>
      </Card>
    </div>
  )
}


function AiKeyCard() {
  const key = useAiStore((s) => s.key)
  const model = useAiStore((s) => s.model)
  const setKey = useAiStore((s) => s.setKey)
  const setModel = useAiStore((s) => s.setModel)
  const clear = useAiStore((s) => s.clear)
  const [draft, setDraft] = useState(key)

  return (
    <Card
      icon="sparkles"
      title="AI 润色（自带 Key，可选）"
      desc="不开也能用：默认走本地规则引擎，完全不联网。填入自己的 API Key 后才会把文本发给 AI 服务商。"
    >
      <div className="space-y-2.5">
        <div className="flex gap-1.5">
          <input
            type="password"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="sk-ant-..."
            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[12px] outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/12"
          />
          <Button
            size="md"
            variant="primary"
            onClick={() => {
              setKey(draft)
              toast.ok(draft.trim() ? '已保存到本机浏览器' : '已清除')
            }}
          >
            保存
          </Button>
          {key && (
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                clear()
                setDraft('')
                toast.ok('已清除 Key')
              }}
            >
              清除
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500">模型</span>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="rounded-lg border border-slate-200 px-2 py-1 text-[11.5px] text-slate-700 outline-none focus:border-accent/60"
          >
            {AI_MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <span className="text-[10.5px] text-slate-400">
            {key ? 'Key 已保存在本机，不会随 JSON 导出' : '未配置 Key 时按钮为灰色'}
          </span>
        </div>

        <ul className="space-y-1 text-[10.5px] leading-relaxed text-slate-500">
          <li>· Key 只存在这台浏览器的 localStorage，不进简历数据、不上传本项目的任何服务器。</li>
          <li>· 点击「用 AI 重新分析」时，简历文本会直接发给 Anthropic，费用由你的账号承担。</li>
          <li>· 公共电脑上不要保存 Key；用完后点「清除」。</li>
          <li>· 需要构建时设置 <code className="rounded bg-slate-100 px-1">VITE_AI_ENABLED=true</code>，否则浏览器的内容安全策略会拦下对外请求。</li>
          <li>· AI 只改写表达，不编造事实；缺少数值时会给「请补充」的追问，所有改动需逐条接受。</li>
        </ul>
      </div>
    </Card>
  )
}
