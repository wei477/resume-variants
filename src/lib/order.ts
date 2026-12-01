import type { ResumeData, SectionKey } from '@/types/resume'

/** 解析 "2021.09" / "2021-09" 这类起始时间，返回「月序号」 */
function parseYm(input: string): number | null {
  const m = (input || '').match(/(\d{4})\D{0,2}(\d{1,2})?/)
  if (!m) return null
  const y = Number(m[1])
  const mo = m[2] ? Math.min(12, Math.max(1, Number(m[2]))) : 1
  return y * 12 + (mo - 1)
}

/** 从业年限（按最早一段工作的开始时间算） */
export function yearsOfExperience(data: ResumeData): number {
  const starts = data.experience
    .map((e) => parseYm(e.start))
    .filter((v): v is number => v !== null)
  if (!starts.length) return 0
  const now = new Date()
  const nowYm = now.getFullYear() * 12 + now.getMonth()
  return Math.max(0, (nowYm - Math.min(...starts)) / 12)
}

/**
 * 章节顺序随工作年限自动调整（方案 v2 第 5 节）：
 * - 社招（有工作经历且满 2 年）：经历在教育之前
 * - 应届 / 经验不足两年：教育在前
 * 用户手动拖拽过就不再自动调整（orderAuto = false）。
 */
export function resolveSectionOrder(
  order: SectionKey[],
  data: ResumeData,
  orderAuto: boolean,
): SectionKey[] {
  if (!orderAuto) return order

  const hasWork = data.experience.some((e) => e.company.trim() || e.role.trim())
  const senior = hasWork && yearsOfExperience(data) >= 2

  const iEdu = order.indexOf('education')
  const iExp = order.indexOf('experience')
  if (iEdu < 0 || iExp < 0) return order

  const expFirst = iExp < iEdu
  if (senior === expFirst) return order

  const next: SectionKey[] = order.filter((k) => k !== 'experience')
  const target = senior ? next.indexOf('education') : next.indexOf('education') + 1
  next.splice(target, 0, 'experience')
  return next
}

/** 顺序是否有差异（用于避免无谓的状态更新） */
export function sameOrder(a: SectionKey[], b: SectionKey[]) {
  return a.length === b.length && a.every((k, i) => k === b[i])
}
