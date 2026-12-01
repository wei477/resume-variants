export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

const PRESENT_WORDS = /^(至今|现在|目前|今)$/

/** 把 {"start":"2021.09","end":"2025.06"} 渲染成 "2021.09 – 2025.06"；英文版把「至今」写成 Present */
export function dateRange(start?: string, end?: string, lang: 'zh' | 'en' = 'zh'): string {
  const s = (start || '').trim()
  let e = (end || '').trim()
  if (lang === 'en' && PRESENT_WORDS.test(e)) e = 'Present'
  if (!s && !e) return ''
  if (!e) return s
  if (!s) return e
  return `${s} – ${e}`
}

/** 文件名安全化：去掉 Windows / macOS 非法字符 */
export function safeFileName(input: string): string {
  return (
    input
      .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || '未命名'
  )
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function debounce<T extends (...args: never[]) => void>(fn: T, wait = 400) {
  let timer: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), wait)
  }
}

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ')

/** 粗略判断是否为空内容（用于「空模块不渲染」） */
export function isBlank(s?: string | null) {
  return !s || !s.trim().length
}
