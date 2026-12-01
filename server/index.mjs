/**
 * 可选的本地/自托管服务：
 *  1. 托管构建产物（dist/），一个进程跑完整站
 *  2. /api/ai/* 转发到 Anthropic，API Key 只存在于服务端环境变量
 *  3. /api/health 供前端探测是否可用
 *
 * 启动： ANTHROPIC_API_KEY=sk-xxx node server/index.mjs
 * 可选： AI_MODEL=claude-haiku-4-5  PORT=8787  DAILY_LIMIT=30
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, '..', 'dist')

const PORT = Number(process.env.PORT || 8787)
const API_KEY = process.env.ANTHROPIC_API_KEY || ''
const MODEL = process.env.AI_MODEL || 'claude-haiku-4-5'
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT || 30)
const MAX_INPUT = 12000
const MAX_TOKENS = 1500

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
}

/** 每日限额（内存态，进程重启清零；多实例部署请换成 Redis） */
const usage = new Map()
function bumpUsage(ip) {
  const day = new Date().toISOString().slice(0, 10)
  const key = `${day}:${ip}`
  const n = (usage.get(key) || 0) + 1
  usage.set(key, n)
  if (usage.size > 5000) usage.clear()
  return n
}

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
    build: (b) => `以下是简历要点，index 是编号：\n${JSON.stringify(
      b.map((x, i) => ({ index: i, text: x.text, tags: x.tags })),
      null,
      1,
    )}`,
  },
  jd: {
    task: `任务：对比岗位描述（JD）与简历，找出简历里没有覆盖的关键要求，并给出「可以补充什么证据」的建议。不要建议用户编造经历。

输出 JSON：{"suggestions":[{"index":-1,"title":"不超过12字的标题","after":"","reason":"具体建议","needsInput":true,"question":"需要用户补充什么"}]}`,
    build: (b) => `岗位描述：\n${String(b.jd || '').slice(0, 5000)}\n\n简历全文：\n${JSON.stringify(b.resume).slice(0, 6000)}`,
  },
  compress: {
    task: `任务：简历超过一页，找出最该压缩的条目（背景铺垫、重复信息、与目标岗位无关的内容），给出删减建议。不要建议删除量化结果。

输出 JSON：{"suggestions":[{"index":数字或-1,"title":"不超过12字的标题","after":"","reason":"具体怎么删","needsInput":false,"question":""}]}`,
    build: (b) =>
      `当前 ${b.pages} 页。简历数据：\n${JSON.stringify(b.resume).slice(0, 8000)}`,
  },
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > 512 * 1024) {
        reject(new Error('payload too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function json(res, code, data) {
  const body = JSON.stringify(data)
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(body)
}

async function callAnthropic(system, user) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Anthropic ${res.status}: ${text.slice(0, 300)}`)
  }
  const data = await res.json()
  const text = (data.content || [])
    .filter((p) => p.type === 'text')
    .map((p) => p.text)
    .join('\n')
  return text
}

function parseJsonLoose(text) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('返回内容不是 JSON')
  return JSON.parse(text.slice(start, end + 1))
}

async function handleAi(kind, payload) {
  const preset = PROMPTS[kind]
  if (!preset) throw new Error('未知的 AI 动作')
  const user = preset.build(payload)
  if (user.length > MAX_INPUT) throw new Error('输入过长，请精简后再试')

  const raw = await callAnthropic(`${SYSTEM_BASE}\n\n${preset.task}`, user)
  const parsed = parseJsonLoose(raw)
  const list = Array.isArray(parsed.suggestions) ? parsed.suggestions : []

  // 把 index 映射回前端可定位的 bullet
  const bullets = Array.isArray(payload.bullets) ? payload.bullets : []
  return list.slice(0, 20).map((s, i) => {
    const src = Number.isInteger(s.index) && s.index >= 0 ? bullets[s.index] : null
    return {
      id: `ai_${Date.now()}_${i}`,
      kind: kind === 'jd' ? 'jd' : kind === 'compress' ? 'compress' : 'polish',
      title: String(s.title || '建议').slice(0, 40),
      before: src?.text || '',
      after: typeof s.after === 'string' && s.after.trim() ? s.after.trim() : undefined,
      reason: String(s.reason || '').slice(0, 300),
      needsInput: !!s.needsInput || !s.after,
      target: src ? { parent: src.parent, parentId: src.parentId, bulletId: src.bulletId } : undefined,
    }
  })
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath)
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html')
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('未找到前端构建产物，请先执行 npm run build')
      return
    }
  }
  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' })
  fs.createReadStream(filePath).pipe(res)
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || '').split('?')[0]

  if (url === '/api/health') {
    return json(res, 200, { ok: true, configured: !!API_KEY, model: MODEL, dailyLimit: DAILY_LIMIT })
  }

  if (url.startsWith('/api/ai/')) {
    if (req.method !== 'POST') return json(res, 405, { error: 'method not allowed' })
    if (!API_KEY) return json(res, 503, { error: '服务端未配置 ANTHROPIC_API_KEY' })

    const ip = req.socket.remoteAddress || 'unknown'
    const used = bumpUsage(ip)
    if (used > DAILY_LIMIT) return json(res, 429, { error: `已达今日限额（${DAILY_LIMIT} 次）` })

    try {
      const body = JSON.parse(await readBody(req))
      const kind = url.slice('/api/ai/'.length)
      const suggestions = await handleAi(kind, body)
      return json(res, 200, { suggestions, remaining: Math.max(0, DAILY_LIMIT - used) })
    } catch (e) {
      return json(res, 500, { error: String(e.message || e) })
    }
  }

  if (url.startsWith('/api/')) return json(res, 404, { error: 'not found' })

  serveStatic(req, res)
})

server.listen(PORT, () => {
  console.log(`[resume-studio] http://localhost:${PORT}`)
  console.log(`  AI: ${API_KEY ? `已启用（${MODEL}，每日 ${DAILY_LIMIT} 次/IP）` : '未配置 ANTHROPIC_API_KEY，前端将使用本地规则引擎'}`)
})
