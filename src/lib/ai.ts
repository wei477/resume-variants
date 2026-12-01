import type { JobVersion, ResumeData } from '@/types/resume'
import { uid } from './utils'
import { bulletRelevance } from './jd'

export interface Suggestion {
  id: string
  kind: 'polish' | 'metric' | 'compress' | 'jd'
  title: string
  before?: string
  after?: string
  reason: string
  /** 可一键应用的目标 bullet */
  target?: { parent: 'experience' | 'projects'; parentId: string; bulletId: string }
  /** 需要用户补充信息后才能生效（不允许 AI 编造数字） */
  needsInput?: boolean
}

const WEAK_VERBS: Array<[RegExp, string]> = [
  [/^负责/, '主导'],
  [/^参与/, '深度参与并推动'],
  [/^协助/, '支撑'],
  [/^配合/, '协同推进'],
  [/^从事/, '负责'],
]

const RESULT_WORDS =
  /(提升|提高|降低|减少|增长|缩短|节省|达到|覆盖|支撑|优化|下降|翻倍|稳定|拦截|控制|减半|翻|从.*?到|由.*?降)/
const EMPTY_WORDS = /(认真|努力|积极|主动|良好|较强|较强|较强|较好的|较强)/g
const QUANT = /\d/

export function localPolishBullets(data: ResumeData): Suggestion[] {
  const out: Suggestion[] = []
  const push = (s: Omit<Suggestion, 'id'>) => out.push({ ...s, id: uid('sg') })

  const scan = (bullets: Array<{ id: string; text: string }>, parent: 'experience' | 'projects', parentId: string) => {
    bullets.forEach((b) => {
      const text = b.text.trim()
      if (!text) return
      const target = { parent, parentId, bulletId: b.id }

      const weak = WEAK_VERBS.find(([re]) => re.test(text))
      if (weak) {
        push({
          kind: 'polish',
          title: '开头动词太弱',
          before: text,
          after: text.replace(weak[0], weak[1]),
          reason: `「${weak[0].source.replace(/[\^$]/g, '')}」只说明职责范围，换成「${weak[1]}」更强调你的主导作用。`,
          target,
        })
      }

      if (!QUANT.test(text)) {
        push({
          kind: 'metric',
          title: '缺少量化结果',
          before: text,
          after: undefined,
          reason: '这条没有任何数字。请补充：这件事让哪个指标从多少变成了多少？（例如「P99 从 480ms 降到 120ms」）',
          target,
          needsInput: true,
        })
      }

      if (!RESULT_WORDS.test(text)) {
        push({
          kind: 'polish',
          title: '只有动作，没有结果',
          before: text,
          after: undefined,
          reason: '建议按「动作 + 方法 + 结果」补齐后半句。此处不替你编造数据：请补充实际结果。',
          target,
          needsInput: true,
        })
      }

      const empties = text.match(EMPTY_WORDS)
      if (empties?.length) {
        push({
          kind: 'polish',
          title: '存在自我评价式空词',
          before: text,
          after: text.replace(EMPTY_WORDS, '').replace(/\s{2,}/g, ' ').replace(/，\s*，/g, '，'),
          reason: `「${empties[0]}」是主观评价，HR 更想看到事实。删掉或用具体事实替代。`,
          target,
        })
      }

      if (text.length > 62 && !/[，。；]/.test(text)) {
        push({
          kind: 'polish',
          title: '单条信息过密',
          before: text,
          after: undefined,
          reason: `这条有 ${text.length} 字且没有断句，建议拆成两条：一条讲做法，一条讲结果。`,
          target,
        })
      }

      if (/我(?!们)/.test(text)) {
        push({
          kind: 'polish',
          title: '出现第一人称',
          before: text,
          after: text.replace(/我(?!们)/g, ''),
          reason: '简历默认主语是自己，出现「我」会显得口语化，建议删掉。',
          target,
        })
      }
    })
  }

  data.experience.forEach((e) => scan(e.bullets, 'experience', e.id))
  data.projects.forEach((p) => scan(p.bullets, 'projects', p.id))
  return out
}

export function localJdSuggestions(data: ResumeData, job: JobVersion): Suggestion[] {
  const out: Suggestion[] = []
  const push = (s: Omit<Suggestion, 'id'>) => out.push({ ...s, id: uid('sg') })

  if (job.missing.length) {
    push({
      kind: 'jd',
      title: `JD 里出现、简历里没提到的 ${job.missing.length} 个关键词`,
      reason: `未覆盖：${job.missing.join('、')}。如果确实具备，请在技能或某条经历里补上对应的具体做法；如果不具备，不必硬凑。`,
      needsInput: true,
    })
  }

  const ranked = [...data.experience, ...data.projects]
    .flatMap((x) => x.bullets)
    .map((b) => ({ b, s: bulletRelevance(b, job.keywords) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)

  if (ranked.length) {
    push({
      kind: 'jd',
      title: '最相关的 3 条会排到前面',
      reason: ranked.map((r) => `「${r.b.text.slice(0, 26)}…」`).join('、'),
    })
  }

  if (job.matched.length) {
    push({
      kind: 'jd',
      title: `已命中 ${job.matched.length} 个关键词`,
      reason: `命中：${job.matched.slice(0, 12).join('、')}${job.matched.length > 12 ? ' 等' : ''}。导出「${job.name}」版本时会自动把相关条目排到前面。`,
    })
  }

  if (job.coverage < 0.55) {
    push({
      kind: 'jd',
      title: '关键词覆盖率偏低',
      reason: `JD 里的 ${job.keywords.length} 个关键词只覆盖了 ${job.matched.length} 个。建议先确认这份 JD 的核心要求是否在你的经历里，再决定要不要投——不要为了覆盖而编造。`,
    })
  }

  return out
}

export function localCompressSuggestions(data: ResumeData, pages: number, job?: JobVersion | null): Suggestion[] {
  if (pages <= 1) return []
  const out: Suggestion[] = []
  const push = (s: Omit<Suggestion, 'id'>) => out.push({ ...s, id: uid('sg') })

  const candidates: Array<{ text: string; len: number; parent: 'experience' | 'projects'; parentId: string; bulletId: string }> = []
  const collect = (bullets: Array<{ id: string; text: string }>, parent: 'experience' | 'projects', parentId: string) =>
    bullets.forEach((b) => candidates.push({ text: b.text, len: b.text.length, parent, parentId, bulletId: b.id }))
  data.experience.forEach((e) => collect(e.bullets, 'experience', e.id))
  data.projects.forEach((p) => collect(p.bullets, 'projects', p.id))

  const need = Math.max(1, (pages - 1) * 6)
  candidates
    .sort((a, b) => b.len - a.len)
    .slice(0, Math.min(need, 6))
    .forEach((c) => {
      push({
        kind: 'compress',
        title: '最长的条目，优先压缩',
        before: c.text,
        reason: `这条 ${c.len} 字，是当前篇幅的主要来源。可删掉背景说明，只保留动作与结果。`,
        target: { parent: c.parent, parentId: c.parentId, bulletId: c.bulletId },
      })
    })

  push({
    kind: 'compress',
    title: '结构性压缩建议',
    reason: `当前共 ${pages} 页。可以：① 早于 5 年的经历只留 1 条；② 项目只保留与目标岗位最相关的 2 个；③ 开启「压到一页」把字号与间距整体收紧 8% 左右。`,
  })

  if (job) {
    push({
      kind: 'compress',
      title: `按「${job.name}」裁剪`,
      reason: '与岗位关键词无关的条目可以整条删掉，读者不会因此觉得内容变少。',
    })
  }

  return out
}

/* ------------------------- 提示词（服务端与直连共用） ------------------------- */

const SYSTEM_BASE = `你是一名资深简历编辑，只做「表达层」的改写，绝不发明事实。

硬性约束（必须遵守）：
1. 不得新增任何经历、公司、项目、技术名词、奖项、数字或时间。
2. 原文没有量化结果时，不要编造数字；改为把 needsInput 置为 true，并在 question 里给出具体追问，例如「请补充：这次优化把哪个指标从多少降到了多少？」
3. 只能调整语序、动词、连接词、拆分合并句子、删除空话套话。
4. 输出必须是 JSON，不要任何解释文字或 Markdown 代码块。`

const PROMPTS = {
  polish: {
    task: `任务：把每条要点改写成「动作 + 方法 + 结果」的结构化表达，去掉「负责了」「参与了」这类弱动词和「认真」「积极」这类空词。

输出 JSON：{"suggestions":[{"index":数字,"title":"不超过12字的标题","after":"改写后的句子（不需要改就留空字符串）","reason":"一句话说明为什么改","needsInput":true/false,"question":"缺少量化时的追问，否则空字符串"}]}`,
    build: (b: { bullets?: Array<{ text: string; tags: string[] }> }) => `以下是简历要点，index 是编号：\n${JSON.stringify(
      (b.bullets ?? []).map((x, i) => ({ index: i, text: x.text, tags: x.tags })),
      null,
      1,
    )}`,
  },
  jd: {
    task: `任务：对比岗位描述（JD）与简历，找出简历里没有覆盖的关键要求，并给出「可以补充什么证据」的建议。不要建议用户编造经历。

输出 JSON：{"suggestions":[{"index":-1,"title":"不超过12字的标题","after":"","reason":"具体建议","needsInput":true,"question":"需要用户补充什么"}]}`,
    build: (b: { jd?: string; resume?: unknown }) =>
      `岗位描述：\n${String(b.jd || '').slice(0, 5000)}\n\n简历全文：\n${JSON.stringify(b.resume).slice(0, 6000)}`,
  },
  compress: {
    task: `任务：简历超过一页，找出最该压缩的条目（背景铺垫、重复信息、与目标岗位无关的内容），给出删减建议。不要建议删除量化结果。

输出 JSON：{"suggestions":[{"index":数字或-1,"title":"不超过12字的标题","after":"","reason":"具体怎么删","needsInput":false,"question":""}]}`,
    build: (b: { pages?: number; resume?: unknown }) => `当前 ${b.pages} 页。简历数据：\n${JSON.stringify(b.resume).slice(0, 8000)}`,
  },
}

/* ------------------------- 可选：服务端 AI 转发 ------------------------- */

export interface AiStatus {
  available: boolean
  model?: string
  reason?: string
}

/** 是否启用服务端 AI 转发：需要显式开启，避免未部署时产生无谓的请求与报错 */
const AI_ENABLED = import.meta.env.VITE_AI_ENABLED === 'true'

export async function checkAiStatus(): Promise<AiStatus> {
  if (!AI_ENABLED) {
    return { available: false, reason: '未启用服务端 AI（设置 VITE_AI_ENABLED=true 并启动 server）' }
  }
  try {
    const res = await fetch('/api/health', { method: 'GET' })
    if (!res.ok) return { available: false, reason: `HTTP ${res.status}` }
    const json = (await res.json()) as { configured?: boolean; model?: string }
    if (!json.configured) return { available: false, reason: '服务端未配置 API Key' }
    return { available: true, model: json.model }
  } catch {
    return { available: false, reason: '未检测到本地 AI 转发服务' }
  }
}

/**
 * 「自带 Key」直连：由浏览器直接请求 Anthropic，Key 只存在用户本机。
 * 需要构建时设置 VITE_AI_ENABLED=true 以放宽 CSP 的 connect-src。
 * 官方对浏览器直连的要求见 Anthropic 文档（需带 dangerous-direct-browser-access 头）。
 */
export async function directSuggest(
  action: 'polish' | 'jd' | 'compress',
  payload: Record<string, unknown>,
  apiKey: string,
  model: string,
): Promise<Suggestion[]> {
  const preset = PROMPTS[action]
  const user = preset.build(payload as never)
  if (user.length > 12000) throw new Error('输入过长，请精简后再试')

  let res: Response
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: SYSTEM_BASE + '\n\n' + preset.task,
        messages: [{ role: 'user', content: user }],
      }),
    })
  } catch {
    throw new Error('请求被浏览器拦截。当前构建可能未允许外部请求（需 VITE_AI_ENABLED=true 重新构建）')
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    if (res.status === 401) throw new Error('API Key 无效或已过期')
    if (res.status === 429) throw new Error('触发了服务商限流，请稍后再试')
    throw new Error(`AI 服务返回 ${res.status}${text ? `：${text.slice(0, 120)}` : ''}`)
  }

  const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> }
  const raw = (data.content ?? [])
    .filter((p) => p.type === 'text')
    .map((p) => p.text ?? '')
    .join('\n')

  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('AI 返回内容不是合法 JSON，请重试')
  const parsed = JSON.parse(raw.slice(start, end + 1)) as { suggestions?: Array<Record<string, unknown>> }
  const list = parsed.suggestions ?? []
  const bullets = Array.isArray(payload.bullets) ? (payload.bullets as Array<Record<string, string>>) : []

  return list.slice(0, 20).map((s, i) => {
    const idx = typeof s.index === 'number' ? s.index : -1
    const src = idx >= 0 ? bullets[idx] : null
    const after = typeof s.after === 'string' ? s.after.trim() : ''
    return {
      id: `ai_${Date.now()}_${i}`,
      kind: action === 'jd' ? 'jd' : action === 'compress' ? 'compress' : 'polish',
      title: String(s.title || '建议').slice(0, 40),
      before: src?.text || '',
      after: after || undefined,
      reason: String(s.reason || '').slice(0, 300),
      needsInput: !!s.needsInput || !after,
      target: src
        ? {
            parent: src.parent as 'experience' | 'projects',
            parentId: src.parentId,
            bulletId: src.bulletId,
          }
        : undefined,
    }
  })
}

export async function remoteSuggest(
  action: 'polish' | 'jd' | 'compress',
  payload: Record<string, unknown>,
): Promise<Suggestion[]> {
  const res = await fetch(`/api/ai/${action}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`AI 服务返回 ${res.status}`)
  const json = (await res.json()) as { suggestions?: Suggestion[] }
  return (json.suggestions ?? []).map((s) => ({ ...s, id: s.id || uid('sg') }))
}
