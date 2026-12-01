import type { ResumeData } from '@/types/resume'

export type HealthLevel = 'error' | 'warn' | 'ok'

export interface HealthItem {
  id: string
  level: HealthLevel
  title: string
  detail: string
}

/** 把 "2021.09" / "2021-9" / "2021/09" / "至今" 解析成「月序号」 */
function parseYm(input: string, now: number): number | null {
  const s = (input || '').trim()
  if (!s) return null
  if (/^(至今|现在|今|present|now)$/i.test(s)) return now
  const m = s.match(/(\d{4})\D{0,2}(\d{1,2})?/)
  if (!m) return null
  const y = Number(m[1])
  const mo = m[2] ? Math.min(12, Math.max(1, Number(m[2]))) : 1
  return y * 12 + (mo - 1)
}

const fmtYm = (v: number) => `${Math.floor(v / 12)}.${String((v % 12) + 1).padStart(2, '0')}`

function overlapIntervals(intervals: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...intervals].sort((a, b) => a[0] - b[0])
  const out: Array<[number, number]> = []
  for (const cur of sorted) {
    const last = out[out.length - 1]
    if (!last || cur[0] > last[1]) out.push([cur[0], cur[1]])
    else last[1] = Math.max(last[1], cur[1])
  }
  return out
}

/**
 * 简历体检：纯本地规则，覆盖文档提到的「长度、空档期、错别字、联系方式缺失」。
 * 只给事实判断，不臆造评价。
 */
export function checkResume(data: ResumeData, pages: number): HealthItem[] {
  const items: HealthItem[] = []
  const push = (level: HealthLevel, title: string, detail: string) =>
    items.push({ id: `h${items.length}`, level, title, detail })

  const now = (() => {
    const d = new Date()
    return d.getFullYear() * 12 + d.getMonth()
  })()

  /* 1. 联系方式 */
  const missing: string[] = []
  if (!data.basics.name.trim()) missing.push('姓名')
  if (!data.basics.phone.trim()) missing.push('手机')
  if (!data.basics.email.trim()) missing.push('邮箱')
  if (missing.length) {
    push('error', `缺少${missing.join('、')}`, 'HR 拿到简历第一件事是联系你，这部分缺失会直接被跳过。')
  } else {
    push('ok', '联系方式完整', '姓名、手机、邮箱都已填写。')
  }

  if (!data.basics.title.trim()) {
    push('warn', '没有写求职意向', '顶部加一个目标岗位名称，能让筛选者三秒内判断你是否匹配。')
  }

  /* 2. 篇幅 */
  const words = [
    data.summary,
    ...data.experience.flatMap((e) => e.bullets.map((b) => b.text)),
    ...data.projects.flatMap((p) => p.bullets.map((b) => b.text)),
  ]
    .join('')
    .replace(/\s/g, '').length

  if (pages > 2) {
    push('warn', `当前 ${pages} 页`, '超过两页的简历在社招里很少被读完，建议压到一页或两页。')
  } else if (pages === 1) {
    push('ok', '篇幅 1 页', `正文约 ${words} 字，适合一屏读完。`)
  } else {
    push('ok', `篇幅 ${pages} 页`, `正文约 ${words} 字，注意第二页不要只剩一两行。`)
  }

  /* 3. 时间空档 */
  const intervals: Array<[number, number]> = []
  data.experience.forEach((e) => {
    const s = parseYm(e.start, now)
    const en = parseYm(e.end || '至今', now)
    if (s !== null && en !== null && en >= s) intervals.push([s, en])
  })
  data.education.forEach((e) => {
    const s = parseYm(e.start, now)
    const en = parseYm(e.end, now)
    if (s !== null && en !== null && en >= s) intervals.push([s, en])
  })

  if (intervals.length >= 2) {
    const merged = overlapIntervals(intervals)
    const gaps: string[] = []
    for (let i = 1; i < merged.length; i += 1) {
      const gap = merged[i][0] - merged[i - 1][1]
      if (gap >= 8) gaps.push(`${fmtYm(merged[i - 1][1])}–${fmtYm(merged[i][0])}（约 ${gap} 个月）`)
    }
    if (gaps.length) {
      push(
        'warn',
        `发现 ${gaps.length} 段经历空档`,
        `${gaps.join('；')}。如果这段时间在学习、备考或休息，建议补一行说明；完全不提反而容易被追问。`,
      )
    } else {
      push('ok', '经历时间连续', '教育和工作时间没有明显空档。')
    }
  }

  /* 4. 量化比例 */
  const bullets = [
    ...data.experience.flatMap((e) => e.bullets),
    ...data.projects.flatMap((p) => p.bullets),
  ].filter((b) => b.text.trim())

  if (bullets.length) {
    const quantified = bullets.filter((b) => /\d/.test(b.text)).length
    const ratio = Math.round((quantified / bullets.length) * 100)
    if (ratio < 50) {
      push(
        'warn',
        `只有 ${ratio}% 的要点带数字`,
        '不是每条都要有指标，但关键成果最好能说出「从多少到多少」。没有数据时不要编，写清范围和规模也可以。',
      )
    } else {
      push('ok', `量化比例 ${ratio}%`, `${bullets.length} 条要点里 ${quantified} 条带了具体数字。`)
    }

    const tooLong = bullets.filter((b) => b.text.length > 90)
    if (tooLong.length) {
      push('warn', `${tooLong.length} 条要点超过 90 字`, '一条要点占三行以上，读者会跳读。建议拆成两条：一条做法，一条结果。')
    }
  } else {
    push('warn', '没有任何经历要点', '至少写一段实习或项目，否则简历只剩教育背景。')
  }

  /* 5. 文字问题 */
  const allText = [
    data.summary,
    ...data.experience.map((e) => `${e.company}${e.role}`),
    ...data.experience.flatMap((e) => e.bullets.map((b) => b.text)),
    ...data.projects.flatMap((p) => [p.name, p.role, ...p.bullets.map((b) => b.text)]),
    ...data.education.flatMap((e) => e.highlights),
  ].join('\n')

  const dup = allText.match(/(的的|了了|是是|，，|。。|、、|；；)/g)
  if (dup?.length) {
    push('warn', `发现 ${dup.length} 处重复标点或字`, `例如「${dup[0]}」，多半是输入时的手误，建议逐条检查。`)
  }

  const fullWidthNum = allText.match(/[０-９]/g)
  if (fullWidthNum?.length) {
    push('warn', `发现 ${fullWidthNum.length} 个全角数字`, '数字统一用半角，看起来更整齐，也方便机器解析。')
  }

  const doubleSpace = allText.match(/ {2,}/g)
  if (doubleSpace?.length) {
    push('warn', `发现 ${doubleSpace.length} 处连续空格`, '导出后可能出现意外的空隙，建议清理。')
  }

  if (!data.skills.some((s) => s.items.length)) {
    push('warn', '没有填写技能', '技能是关键词匹配的主要来源，至少写三组：语言、工具、业务能力。')
  }

  if (data.summary.trim().length > 220) {
    push('warn', '个人简介偏长', `当前 ${data.summary.trim().length} 字，建议控制在 120 字以内，把细节留给经历。`)
  }

  const order: Record<HealthLevel, number> = { error: 0, warn: 1, ok: 2 }
  return items.sort((a, b) => order[a.level] - order[b.level])
}
