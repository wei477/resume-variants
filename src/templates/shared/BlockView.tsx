import type { Block } from './blocks'
import type { EducationItem, ExperienceItem, ProjectItem, ResumeData, SectionKey } from '@/types/resume'
import { dateRange } from '@/lib/utils'
import { sectionTitle } from './blocks'
import { langOf, type Lang } from '@/lib/labels'

function Bullets({
  items,
  showTags,
}: {
  items: Array<{ id: string; text: string; tags: string[] }>
  showTags: boolean
}) {
  if (!items.length) return null
  return (
    <ul className="rs-bullets">
      {items.map((b) => (
        <li className="rs-bullet" key={b.id}>
          <span className="rs-bullet__text">{b.text}</span>
          {showTags &&
            b.tags.map((t) => (
              <span className="rs-tag" key={`${b.id}-${t}`}>
                {t}
              </span>
            ))}
        </li>
      ))}
    </ul>
  )
}

function EduView({ item, bid, lang }: { item: EducationItem; bid: string; lang: Lang }) {
  const range = dateRange(item.start, item.end, lang)
  const sub = [item.degree, item.major].filter(Boolean).join(' · ')
  return (
    <div className="rs-entry" data-bid={bid} data-kind="edu">
      <div className="rs-entry__head">
        <div className="rs-entry__left">
          <span className="rs-entry__org">{item.school}</span>
          {sub && <span className="rs-entry__role">{sub}</span>}
        </div>
        {range && <span className="rs-entry__date">{range}</span>}
      </div>
      {item.highlights.length > 0 && (
        <ul className="rs-bullets">
          {item.highlights.map((h, i) => (
            <li className="rs-bullet" key={i}>
              <span className="rs-bullet__text">{h}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ExpView({ item, showTags, bid, lang }: { item: ExperienceItem; showTags: boolean; bid: string; lang: Lang }) {
  const range = dateRange(item.start, item.end, lang)
  const meta = [item.role, item.location].filter(Boolean).join(' · ')
  return (
    <div className="rs-entry" data-bid={bid} data-kind="exp">
      <div className="rs-entry__head">
        <div className="rs-entry__left">
          <span className="rs-entry__org">{item.company}</span>
          {meta && <span className="rs-entry__role">{meta}</span>}
        </div>
        {range && <span className="rs-entry__date">{range}</span>}
      </div>
      <Bullets items={item.bullets} showTags={showTags} />
    </div>
  )
}

function ProjectView({ item, showTags, bid, lang }: { item: ProjectItem; showTags: boolean; bid: string; lang: Lang }) {
  const range = dateRange(item.start, item.end, lang)
  return (
    <div className="rs-entry" data-bid={bid} data-kind="prj">
      <div className="rs-entry__head">
        <div className="rs-entry__left">
          <span className="rs-entry__org">{item.name}</span>
          {item.role && <span className="rs-entry__role">{item.role}</span>}
        </div>
        {range && <span className="rs-entry__date">{range}</span>}
      </div>
      {(item.stack.length > 0 || item.link) && (
        <div className="rs-entry__sub">
          {item.link && (
            <a
              className="rs-link"
              href={/^https?:\/\//i.test(item.link) ? item.link : `https://${item.link}`}
              rel="noreferrer"
            >
              {item.link}
            </a>
          )}
          {item.stack.length > 0 && (
            <span className="rs-stack">
              {item.stack.map((s) => (
                <span className="rs-chip" key={s}>
                  {s}
                </span>
              ))}
            </span>
          )}
        </div>
      )}
      <Bullets items={item.bullets} showTags={showTags} />
    </div>
  )
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

interface BlockViewProps {
  block: Block
  data: ResumeData
  showTags: boolean
  first: boolean
  ordOf: (section: SectionKey) => number
  numbered: boolean
}

export function BlockView({ block, data, showTags, first, ordOf, numbered }: BlockViewProps) {
  switch (block.kind) {
    case 'title':
      return (
        <h2
          className={`rs-sec-title${first ? ' rs-sec-title--first' : ''}`}
          data-section={block.section}
          data-bid={block.id}
        >
          {numbered && (
            <span className="rs-sec-title__ord">{ROMAN[ordOf(block.section)] ?? ordOf(block.section) + 1}.</span>
          )}
          {sectionTitle(block.section, langOf(data))}
          {block.cont && <span className="rs-sec-title__cont">（续）</span>}
        </h2>
      )
    case 'summary':
      return (
        <p className="rs-summary" data-bid={block.id}>
          {data.summary}
        </p>
      )
    case 'edu':
      return <EduView item={block.item} bid={block.id} lang={langOf(data)} />
    case 'exp':
      return <ExpView item={block.item} showTags={showTags} bid={block.id} lang={langOf(data)} />
    case 'prj':
      return <ProjectView item={block.item} showTags={showTags} bid={block.id} lang={langOf(data)} />
    case 'skills':
      return (
        <div className="rs-rowlist" data-bid={block.id} data-kind="skills">
          {data.skills
            .filter((s) => s.group || s.items.length)
            .map((s) => (
              <div className="rs-skill-row" key={s.id}>
                {s.group && <span className="rs-skill-group">{s.group}</span>}
                <span className="rs-skill-items">{s.items.join('、')}</span>
              </div>
            ))}
        </div>
      )
    case 'awards':
      return (
        <div className="rs-rowlist" data-bid={block.id} data-kind="awards">
          {data.awards
            .filter((a) => a.title)
            .map((a) => (
              <div className="rs-row" key={a.id}>
                <span className="rs-row__main">{a.title}</span>
                <span className="rs-row__meta">{[a.issuer, a.date].filter(Boolean).join(' · ')}</span>
              </div>
            ))}
        </div>
      )
    case 'certs':
      return (
        <div className="rs-rowlist" data-bid={block.id} data-kind="certs">
          {data.certificates
            .filter((c) => c.name)
            .map((c) => (
              <div className="rs-row" key={c.id}>
                <span className="rs-row__main">{c.name}</span>
                <span className="rs-row__meta">{[c.issuer, c.date].filter(Boolean).join(' · ')}</span>
              </div>
            ))}
        </div>
      )
    default:
      return null
  }
}
