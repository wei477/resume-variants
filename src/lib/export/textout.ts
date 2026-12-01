import type { JobVersion, ResumeData, SectionKey } from '@/types/resume'
import { sectionLabel, langOf } from '@/lib/labels'
import { dateRange } from '@/lib/utils'
import { allVisibleSections, sortSkillsByJob } from '@/templates/shared/blocks'
import { rankBullets } from '@/lib/jd'

interface TextBuildOptions {
  data: ResumeData
  sectionOrder: SectionKey[]
  job?: JobVersion | null
}

const absUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)

function contactLine(data: ResumeData): string[] {
  const contacts = [data.basics.phone, data.basics.email, data.basics.city].filter(Boolean)
  const links = data.basics.links
    .filter((l) => l.url || l.label)
    .map((l) => `${l.label ? `${l.label}：` : ''}${l.url || l.label}`)
  return [...contacts, ...links]
}

/**
 * Markdown：保留全部文字内容与层级，丢掉颜色、分栏、头像等纯视觉信息。
 * 适合放进 Git 仓库、README、笔记软件里做二次编辑。
 */
export function toMarkdown({ data, sectionOrder, job }: TextBuildOptions): string {
  const out: string[] = []
  out.push(`# ${data.basics.name || '姓名'}`)
  if (data.basics.title) out.push(`**${data.basics.title}**`)
  const contacts = contactLine(data)
  if (contacts.length) out.push(contacts.join(' · '))

  for (const key of allVisibleSections(data, sectionOrder)) {
    out.push('', `## ${sectionLabel(key, langOf(data))}`, '')

    switch (key) {
      case 'summary':
        out.push(data.summary.trim())
        break
      case 'education':
        data.education.forEach((e) => {
          const sub = [e.degree, e.major].filter(Boolean).join(' · ')
          out.push(`### ${[e.school, sub].filter(Boolean).join(' · ')}`)
          const range = dateRange(e.start, e.end, langOf(data))
          if (range) out.push(`*${range}*`)
          e.highlights.filter(Boolean).forEach((h) => out.push(`- ${h}`))
          out.push('')
        })
        break
      case 'experience':
        data.experience.forEach((e) => {
          const sub = [e.role, e.location].filter(Boolean).join(' · ')
          out.push(`### ${[e.company, sub].filter(Boolean).join(' · ')}`)
          const range = dateRange(e.start, e.end, langOf(data))
          if (range) out.push(`*${range}*`)
          rankBullets(e.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(`- ${b.text}`))
          out.push('')
        })
        break
      case 'projects':
        data.projects.forEach((p) => {
          out.push(`### ${[p.name, p.role].filter(Boolean).join(' · ')}`)
          const meta = [dateRange(p.start, p.end, langOf(data)), p.stack.join(' / ')].filter(Boolean).join(' · ')
          if (meta) out.push(`*${meta}*`)
          rankBullets(p.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(`- ${b.text}`))
          if (p.link) out.push(`[${p.link}](${absUrl(p.link)})`)
          out.push('')
        })
        break
      case 'skills':
        sortSkillsByJob(data.skills.filter((s) => s.group || s.items.length), job).forEach((s) =>
          out.push(`- **${s.group}**：${s.items.join('、')}`),
        )
        break
      case 'awards':
        data.awards
          .filter((a) => a.title)
          .forEach((a) => out.push(`- ${a.title}${a.issuer || a.date ? `（${[a.issuer, a.date].filter(Boolean).join(' · ')}）` : ''}`))
        break
      case 'certificates':
        data.certificates
          .filter((c) => c.name)
          .forEach((c) => out.push(`- ${c.name}${c.issuer || c.date ? `（${[c.issuer, c.date].filter(Boolean).join(' · ')}）` : ''}`))
        break
    }
  }

  out.push('', '---', '', '_由「简历分身」导出，Markdown 版本不含颜色与分栏等排版信息。_')
  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}

/**
 * 纯文本：只保留可复制的文字，用于粘贴到招聘网站的表单里。
 * 用等宽短横线和空行表达层级，不依赖任何 Markdown 语法。
 */
export function toPlainText({ data, sectionOrder, job }: TextBuildOptions): string {
  const out: string[] = []
  const line = (n = 1) => out.push(...Array.from({ length: n }, () => ''))

  out.push(data.basics.name || '姓名')
  if (data.basics.title) out.push(data.basics.title)
  const contacts = contactLine(data)
  if (contacts.length) out.push(contacts.join('  |  '))
  line()

  for (const key of allVisibleSections(data, sectionOrder)) {
    out.push(`【${sectionLabel(key, langOf(data))}】`)

    switch (key) {
      case 'summary':
        out.push(data.summary.trim())
        break
      case 'education':
        data.education.forEach((e) => {
          const sub = [e.degree, e.major].filter(Boolean).join(' · ')
          const range = dateRange(e.start, e.end, langOf(data))
          out.push(`${[e.school, sub].filter(Boolean).join(' · ')}${range ? `    ${range}` : ''}`)
          e.highlights.filter(Boolean).forEach((h) => out.push(`  · ${h}`))
        })
        break
      case 'experience':
        data.experience.forEach((e) => {
          const sub = [e.role, e.location].filter(Boolean).join(' · ')
          const range = dateRange(e.start, e.end, langOf(data))
          out.push(`${[e.company, sub].filter(Boolean).join(' · ')}${range ? `    ${range}` : ''}`)
          rankBullets(e.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(`  · ${b.text}`))
        })
        break
      case 'projects':
        data.projects.forEach((p) => {
          const range = dateRange(p.start, p.end, langOf(data))
          out.push(`${[p.name, p.role].filter(Boolean).join(' · ')}${range ? `    ${range}` : ''}`)
          if (p.stack.length) out.push(`  技术栈：${p.stack.join(' / ')}`)
          rankBullets(p.bullets.filter((b) => b.text.trim()), job).forEach((b) => out.push(`  · ${b.text}`))
          if (p.link) out.push(`  链接：${p.link}`)
        })
        break
      case 'skills':
        sortSkillsByJob(data.skills.filter((s) => s.group || s.items.length), job).forEach((s) =>
          out.push(`${s.group}：${s.items.join('、')}`),
        )
        break
      case 'awards':
        data.awards
          .filter((a) => a.title)
          .forEach((a) => out.push(`${a.title}${a.issuer || a.date ? `（${[a.issuer, a.date].filter(Boolean).join(' · ')}）` : ''}`))
        break
      case 'certificates':
        data.certificates
          .filter((c) => c.name)
          .forEach((c) => out.push(`${c.name}${c.issuer || c.date ? `（${[c.issuer, c.date].filter(Boolean).join(' · ')}）` : ''}`))
        break
    }
    line()
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n')
}
