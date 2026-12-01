import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import type { Basics, EducationItem, ExperienceItem, ProjectItem, ResumeData, SectionKey } from '@/types/resume'
import { SECTION_LABELS } from '@/lib/sampleData'
import {
  newAward,
  newCertificate,
  newEducation,
  newExperience,
  newProject,
  newSkillGroup,
  useEffectiveOrder,
  useResumeStore,
} from '@/store/useResumeStore'
import { Field, Icon, IconButton, TagInput, TextArea, TextInput, useDragList, type DragHandleProps } from '@/components/ui'
import { cx } from '@/lib/utils'

/* ------------------------- 防抖写入 ------------------------- */
function useLazyPatch<T extends object>(cb: (patch: Partial<T>) => void, delay = 130) {
  const cbRef = useRef(cb)
  cbRef.current = cb
  const pending = useRef<Partial<T> | null>(null)
  const timer = useRef<number | null>(null)

  const flush = useCallback(() => {
    if (pending.current) {
      cbRef.current(pending.current)
      pending.current = null
    }
  }, [])

  useEffect(() => () => flush(), [flush])

  return useCallback(
    (patch: Partial<T>) => {
      pending.current = { ...(pending.current ?? {}), ...patch }
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        timer.current = null
        flush()
      }, delay)
    },
    [delay, flush],
  )
}

function useFormPatch<T extends object>(initial: Partial<T>, onPatch: (patch: Partial<T>) => void) {
  const { register, watch } = useForm<Partial<T>>({ defaultValues: initial as never })
  const emit = useLazyPatch<T>(onPatch)
  useEffect(() => {
    const sub = watch((values) => emit(values as Partial<T>))
    return () => sub.unsubscribe()
  }, [watch, emit])
  return register
}

/* ------------------------- 模块卡片 ------------------------- */
function SectionCard({
  sectionKey,
  index,
  count,
  onAdd,
  children,
  dragProps,
  isDragging,
  isOver,
}: {
  sectionKey: SectionKey
  index: number
  count: number
  onAdd?: () => void
  children: ReactNode
  dragProps: DragHandleProps
  isDragging: boolean
  isOver: boolean
}) {
  const collapsed = useResumeStore((s) => !!s.collapsed[sectionKey])
  const toggle = useResumeStore((s) => s.toggleCollapsed)

  return (
    <section
      id={`sec-${sectionKey}`}
      className={cx(
        'overflow-hidden rounded-xl border bg-white transition-all',
        isDragging ? 'border-accent/60 opacity-60' : 'border-slate-200',
        isOver && !isDragging && 'border-accent/50 ring-2 ring-accent/10',
      )}
    >
      <div className="flex items-center gap-1.5 px-2.5 py-2">
        <span
          {...dragProps}
          className="cursor-grab rounded p-0.5 text-slate-300 hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
          title="拖拽调整模块顺序"
        >
          <Icon name="drag" className="h-3.5 w-3.5" />
        </span>
        <button
          className="flex flex-1 items-center gap-2 text-left"
          onClick={() => toggle(sectionKey)}
          aria-expanded={!collapsed}
        >
          <span className="text-[13px] font-semibold text-slate-800">{SECTION_LABELS[sectionKey]}</span>
          {count > 0 && (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-500">
              {count}
            </span>
          )}
          <span className="ml-auto text-[10px] tabular-nums text-slate-300">{index + 1}</span>
        </button>
        {onAdd && (
          <IconButton
            icon="plus"
            label={`新增${SECTION_LABELS[sectionKey]}`}
            onClick={() => {
              onAdd()
              if (collapsed) toggle(sectionKey)
            }}
          />
        )}
        <IconButton
          icon={collapsed ? 'down' : 'up'}
          label={collapsed ? '展开' : '收起'}
          onClick={() => toggle(sectionKey)}
        />
      </div>
      {!collapsed && <div className="border-t border-slate-100 px-2.5 pb-2.5 pt-2.5">{children}</div>}
    </section>
  )
}

/* ------------------------- 单条容器 ------------------------- */
function EntryBox({
  index,
  total,
  onRemove,
  onMove,
  dragProps,
  isDragging,
  isOver,
  children,
}: {
  index: number
  total: number
  onRemove: () => void
  onMove: (dir: -1 | 1) => void
  dragProps: DragHandleProps
  isDragging: boolean
  isOver: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cx(
        'rounded-lg border bg-white',
        isDragging ? 'border-accent/60 opacity-60' : 'border-slate-200',
        isOver && !isDragging && 'border-accent/50',
      )}
    >
      <div className="flex items-center gap-1 border-b border-dashed border-slate-100 px-1.5 py-1">
        <span
          {...dragProps}
          className="cursor-grab rounded p-0.5 text-slate-300 hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing"
        >
          <Icon name="drag" className="h-3 w-3" />
        </span>
        <span className="text-[10px] font-medium tabular-nums text-slate-400">#{index + 1}</span>
        <div className="ml-auto flex items-center">
          <IconButton icon="up" label="上移" disabled={index === 0} onClick={() => onMove(-1)} />
          <IconButton icon="down" label="下移" disabled={index === total - 1} onClick={() => onMove(1)} />
          <IconButton icon="trash" label="删除" onClick={onRemove} className="hover:bg-rose-50 hover:text-rose-600" />
        </div>
      </div>
      <div className="space-y-2 px-2.5 py-2.5">{children}</div>
    </div>
  )
}

/* ------------------------- 基本信息 ------------------------- */
function BasicsForm() {
  const basics = useResumeStore((s) => s.data.basics)
  const setBasics = useResumeStore((s) => s.setBasics)
  const register = useFormPatch<Basics>(
    {
      name: basics.name,
      title: basics.title,
      phone: basics.phone,
      email: basics.email,
      city: basics.city,
    },
    setBasics,
  )

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 px-2.5 py-2">
        <span className="p-0.5 text-slate-300">
          <Icon name="user" className="h-3.5 w-3.5" />
        </span>
        <span className="text-[13px] font-semibold text-slate-800">个人信息</span>
        <span className="ml-auto text-[10px] text-slate-400">固定展示在简历顶部</span>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-2.5 py-2.5">
        <Field label="姓名" className="col-span-1">
          <TextInput placeholder="张三" {...register('name')} />
        </Field>
        <Field label="求职意向 / 头衔">
          <TextInput placeholder="后端开发工程师" {...register('title')} />
        </Field>
        <Field label="手机">
          <TextInput placeholder="138-0000-0000" {...register('phone')} />
        </Field>
        <Field label="邮箱">
          <TextInput placeholder="you@example.com" {...register('email')} />
        </Field>
        <Field label="城市" className="col-span-2">
          <TextInput placeholder="杭州" {...register('city')} />
        </Field>
      </div>
      <div className="border-t border-slate-100 px-2.5 py-2.5">
        <LinkEditor />
        <AvatarEditor />
      </div>
    </section>
  )
}

function LinkEditor() {
  const links = useResumeStore((s) => s.data.basics.links)
  const setBasics = useResumeStore((s) => s.setBasics)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500">链接（GitHub / 作品集 / 博客）</span>
        <IconButton
          icon="plus"
          label="新增链接"
          onClick={() =>
            setBasics({ links: [...links, { id: `lnk_${Date.now()}`, label: '', url: '' }] })
          }
        />
      </div>
      <div className="space-y-1.5">
        {links.map((l, i) => (
          <div key={l.id} className="flex items-center gap-1.5">
            <TextInput
              className="!w-20 flex-none"
              placeholder="标签"
              value={l.label}
              onChange={(e) => {
                const next = links.slice()
                next[i] = { ...l, label: e.target.value }
                setBasics({ links: next })
              }}
            />
            <TextInput
              className="min-w-0 flex-1"
              placeholder="github.com/yourname"
              value={l.url}
              onChange={(e) => {
                const next = links.slice()
                next[i] = { ...l, url: e.target.value }
                setBasics({ links: next })
              }}
            />
            <IconButton
              icon="trash"
              label="删除链接"
              onClick={() => setBasics({ links: links.filter((x) => x.id !== l.id) })}
            />
          </div>
        ))}
        {!links.length && <p className="text-[11px] text-slate-400">还没有链接，点击右上角 + 添加</p>}
      </div>
    </div>
  )
}

function AvatarEditor() {
  const avatar = useResumeStore((s) => s.data.basics.avatar)
  const setBasics = useResumeStore((s) => s.setBasics)
  const inputRef = useRef<HTMLInputElement>(null)

  const pick = (file?: File | null) => {
    if (!file) return
    if (file.size > 900_000) {
      alert('图片超过 900KB，请先压缩后再上传（头像只出现在支持头像的模板里）')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setBasics({ avatar: String(reader.result) })
    reader.readAsDataURL(file)
  }

  return (
    <div className="mt-2.5 flex items-center gap-2.5 border-t border-dashed border-slate-100 pt-2.5">
      <div className="flex h-9 w-9 flex-none items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
        {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <Icon name="user" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-slate-600">头像（可选）</p>
        <p className="text-[10px] text-slate-400">仅「左右双栏」「设计创意」模板会展示，建议 1:1 正方形</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <button
        onClick={() => inputRef.current?.click()}
        className="rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
      >
        上传
      </button>
      {avatar && (
        <button
          onClick={() => setBasics({ avatar: '' })}
          className="rounded-md px-1.5 py-1 text-[11px] text-slate-400 hover:text-rose-600"
        >
          移除
        </button>
      )}
    </div>
  )
}

/* ------------------------- 简介 ------------------------- */
function SummaryBody() {
  const summary = useResumeStore((s) => s.data.summary)
  const setSummary = useResumeStore((s) => s.setSummary)
  return (
    <div>
      <TextArea
        rows={5}
        defaultValue={summary}
        placeholder="一句话说明你是谁、做什么、最拿得出手的一两个结果。例如：三年服务端研发，主导过订单服务拆分，P99 从 480ms 降到 120ms。"
        onChange={(e) => setSummary(e.target.value)}
      />
      <p className="mt-1 text-[10px] text-slate-400">建议 60–120 字。空着不会显示该模块。</p>
    </div>
  )
}

/* ------------------------- 教育 ------------------------- */
function EducationBody() {
  const items = useResumeStore((s) => s.data.education)
  const { addItem, updateItem, removeItem, moveItem } = useResumeStore()
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => moveItem('education', f, t))

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <EducationEntry
          key={item.id}
          item={item}
          index={i}
          total={items.length}
          onPatch={(p) => updateItem('education', item.id, p)}
          onRemove={() => removeItem('education', item.id)}
          onMove={(d) => moveItem('education', i, i + d)}
          dragProps={handlers(i)}
          isDragging={dragIndex === i}
          isOver={overIndex === i}
        />
      ))}
      <AddButton label="新增教育经历" onClick={() => addItem('education', newEducation())} />
    </div>
  )
}

function EducationEntry({
  item,
  index,
  total,
  onPatch,
  onRemove,
  onMove,
  dragProps,
  isDragging,
  isOver,
}: {
  item: ResumeData['education'][number]
  index: number
  total: number
  onPatch: (p: Partial<ResumeData['education'][number]>) => void
  onRemove: () => void
  onMove: (d: -1 | 1) => void
  dragProps: DragHandleProps
  isDragging: boolean
  isOver: boolean
}) {
  const register = useFormPatch<EducationItem>(
    { school: item.school, degree: item.degree, major: item.major, start: item.start, end: item.end },
    onPatch,
  )
  const [highlights, setHighlights] = useState(item.highlights.join('\n'))

  return (
    <EntryBox {...{ index, total, onRemove, onMove, dragProps, isDragging, isOver }}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="学校">
          <TextInput placeholder="示例大学" {...register('school')} />
        </Field>
        <Field label="学历">
          <TextInput placeholder="本科 / 硕士" {...register('degree')} />
        </Field>
        <Field label="专业">
          <TextInput placeholder="计算机科学与技术" {...register('major')} />
        </Field>
        <div className="grid grid-cols-2 gap-1.5">
          <Field label="开始">
            <TextInput placeholder="2017.09" {...register('start')} />
          </Field>
          <Field label="结束">
            <TextInput placeholder="2021.06" {...register('end')} />
          </Field>
        </div>
      </div>
      <Field label="补充说明" hint="每行一条">
        <TextArea
          rows={2}
          value={highlights}
          placeholder={'主修课程：数据结构、操作系统\nGPA 3.7/4.0，专业前 10%'}
          onChange={(e) => {
            setHighlights(e.target.value)
            onPatch({ highlights: e.target.value.split('\n').filter((l) => l.trim()) })
          }}
        />
      </Field>
    </EntryBox>
  )
}

/* ------------------------- 经历 ------------------------- */
function ExperienceBody() {
  const items = useResumeStore((s) => s.data.experience)
  const { addItem, updateItem, removeItem, moveItem } = useResumeStore()
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => moveItem('experience', f, t))

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <ExperienceEntry
          key={item.id}
          item={item}
          index={i}
          total={items.length}
          onPatch={(p) => updateItem('experience', item.id, p)}
          onRemove={() => removeItem('experience', item.id)}
          onMove={(d) => moveItem('experience', i, i + d)}
          dragProps={handlers(i)}
          isDragging={dragIndex === i}
          isOver={overIndex === i}
        />
      ))}
      <AddButton label="新增经历" onClick={() => addItem('experience', newExperience())} />
    </div>
  )
}

function ExperienceEntry({
  item,
  index,
  total,
  onPatch,
  onRemove,
  onMove,
  dragProps,
  isDragging,
  isOver,
}: {
  item: ResumeData['experience'][number]
  index: number
  total: number
  onPatch: (p: Partial<ResumeData['experience'][number]>) => void
  onRemove: () => void
  onMove: (d: -1 | 1) => void
  dragProps: DragHandleProps
  isDragging: boolean
  isOver: boolean
}) {
  const register = useFormPatch<ExperienceItem>(
    {
      company: item.company,
      role: item.role,
      location: item.location,
      start: item.start,
      end: item.end,
    },
    onPatch,
  )

  return (
    <EntryBox {...{ index, total, onRemove, onMove, dragProps, isDragging, isOver }}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="公司 / 组织">
          <TextInput placeholder="示例科技有限公司" {...register('company')} />
        </Field>
        <Field label="职位">
          <TextInput placeholder="后端开发工程师" {...register('role')} />
        </Field>
        <Field label="地点">
          <TextInput placeholder="杭州" {...register('location')} />
        </Field>
        <div className="grid grid-cols-2 gap-1.5">
          <Field label="开始">
            <TextInput placeholder="2023.03" {...register('start')} />
          </Field>
          <Field label="结束">
            <TextInput placeholder="至今" {...register('end')} />
          </Field>
        </div>
      </div>
      <BulletEditor bullets={item.bullets} onChange={(bullets) => onPatch({ bullets })} />
    </EntryBox>
  )
}

/* ------------------------- 项目 ------------------------- */
function ProjectsBody() {
  const items = useResumeStore((s) => s.data.projects)
  const { addItem, updateItem, removeItem, moveItem } = useResumeStore()
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => moveItem('projects', f, t))

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <ProjectEntry
          key={item.id}
          item={item}
          index={i}
          total={items.length}
          onPatch={(p) => updateItem('projects', item.id, p)}
          onRemove={() => removeItem('projects', item.id)}
          onMove={(d) => moveItem('projects', i, i + d)}
          dragProps={handlers(i)}
          isDragging={dragIndex === i}
          isOver={overIndex === i}
        />
      ))}
      <AddButton label="新增项目" onClick={() => addItem('projects', newProject())} />
    </div>
  )
}

function ProjectEntry({
  item,
  index,
  total,
  onPatch,
  onRemove,
  onMove,
  dragProps,
  isDragging,
  isOver,
}: {
  item: ResumeData['projects'][number]
  index: number
  total: number
  onPatch: (p: Partial<ResumeData['projects'][number]>) => void
  onRemove: () => void
  onMove: (d: -1 | 1) => void
  dragProps: DragHandleProps
  isDragging: boolean
  isOver: boolean
}) {
  const register = useFormPatch<ProjectItem>(
    { name: item.name, role: item.role, start: item.start, end: item.end, link: item.link },
    onPatch,
  )

  return (
    <EntryBox {...{ index, total, onRemove, onMove, dragProps, isDragging, isOver }}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="项目名称">
          <TextInput placeholder="实时指标看板" {...register('name')} />
        </Field>
        <Field label="你的角色">
          <TextInput placeholder="技术负责人" {...register('role')} />
        </Field>
        <div className="grid grid-cols-2 gap-1.5">
          <Field label="开始">
            <TextInput placeholder="2023.08" {...register('start')} />
          </Field>
          <Field label="结束">
            <TextInput placeholder="2024.02" {...register('end')} />
          </Field>
        </div>
        <Field label="链接">
          <TextInput placeholder="github.com/..." {...register('link')} />
        </Field>
      </div>
      <Field label="技术栈" hint="回车添加">
        <TagInput value={item.stack} onChange={(stack) => onPatch({ stack })} placeholder="Go / Kafka / React" />
      </Field>
      <BulletEditor bullets={item.bullets} onChange={(bullets) => onPatch({ bullets })} />
    </EntryBox>
  )
}

/* ------------------------- Bullet 编辑器 ------------------------- */
function BulletEditor({
  bullets,
  onChange,
}: {
  bullets: ResumeData['experience'][number]['bullets']
  onChange: (b: ResumeData['experience'][number]['bullets']) => void
}) {
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => {
    const next = bullets.slice()
    const [m] = next.splice(f, 1)
    next.splice(t, 0, m)
    onChange(next)
  })

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500">
          要点 <span className="font-normal text-slate-400">（建议「动作 + 方法 + 结果」）</span>
        </span>
        <button
          onClick={() => onChange([...bullets, { id: `b_${Date.now()}`, text: '', tags: [] }])}
          className="flex items-center gap-0.5 text-[11px] text-accent hover:text-accent-deep"
        >
          <Icon name="plus" className="h-3 w-3" />
          添加
        </button>
      </div>
      <div className="space-y-1.5">
        {bullets.map((b, i) => (
          <div
            key={b.id}
            className={cx(
              'rounded-md border bg-slate-50/60 p-1.5',
              dragIndex === i ? 'border-accent/60 opacity-60' : 'border-slate-200',
              overIndex === i && dragIndex !== i && 'border-accent/50',
            )}
          >
            <div className="flex gap-1">
              <span
                {...handlers(i)}
                className="mt-1 h-4 cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing"
              >
                <Icon name="drag" className="h-3 w-3" />
              </span>
              <TextArea
                rows={2}
                className="min-h-8 flex-1 border-transparent bg-white text-[12.5px] focus:border-accent/50"
                placeholder="主导订单服务拆分，接口 P99 从 480ms 降到 120ms"
                value={b.text}
                onChange={(e) => {
                  const next = bullets.slice()
                  next[i] = { ...b, text: e.target.value }
                  onChange(next)
                }}
              />
              <IconButton
                icon="trash"
                label="删除要点"
                onClick={() => onChange(bullets.filter((x) => x.id !== b.id))}
                className="mt-0.5 hover:bg-rose-50 hover:text-rose-600"
              />
            </div>
            <div className="mt-1 pl-4">
              <TagInput
                value={b.tags}
                onChange={(tags) => {
                  const next = bullets.slice()
                  next[i] = { ...b, tags }
                  onChange(next)
                }}
                placeholder="打标签，如 后端、数据（岗位定制时按标签排序）"
                className="min-h-7 border-transparent bg-white py-0.5"
              />
            </div>
          </div>
        ))}
        {!bullets.length && <p className="py-1 text-[11px] text-slate-400">还没有要点，点「添加」写第一条</p>}
      </div>
    </div>
  )
}

/* ------------------------- 技能 / 奖项 / 证书 ------------------------- */
function SkillsBody() {
  const items = useResumeStore((s) => s.data.skills)
  const { addItem, updateItem, removeItem, moveItem } = useResumeStore()
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => moveItem('skills', f, t))

  return (
    <div className="space-y-2">
      {items.map((g, i) => (
        <div
          key={g.id}
          className={cx(
            'rounded-lg border p-1.5',
            dragIndex === i ? 'border-accent/60 opacity-60' : 'border-slate-200',
            overIndex === i && dragIndex !== i && 'border-accent/50',
          )}
        >
          <div className="flex items-center gap-1">
            <span
              {...handlers(i)}
              className="cursor-grab text-slate-300 hover:text-slate-500 active:cursor-grabbing"
            >
              <Icon name="drag" className="h-3 w-3" />
            </span>
            <TextInput
              className="h-7 flex-none basis-24 border-transparent bg-slate-50 text-[12px]"
              placeholder="分组名"
              value={g.group}
              onChange={(e) => updateItem('skills', g.id, { group: e.target.value })}
            />
            <IconButton icon="trash" label="删除分组" onClick={() => removeItem('skills', g.id)} />
          </div>
          <div className="mt-1 pl-4">
            <TagInput value={g.items} onChange={(v) => updateItem('skills', g.id, { items: v })} placeholder="回车添加技能" />
          </div>
        </div>
      ))}
      <AddButton label="新增技能分组" onClick={() => addItem('skills', newSkillGroup())} />
    </div>
  )
}

function AwardsBody() {
  const items = useResumeStore((s) => s.data.awards)
  const { addItem, updateItem, removeItem } = useResumeStore()
  return (
    <div className="space-y-1.5">
      {items.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-1.5">
          <TextInput
            className="min-w-0 flex-1"
            placeholder="奖项名称"
            value={a.title}
            onChange={(e) => updateItem('awards', a.id, { title: e.target.value })}
          />
          <TextInput
            className="!w-24 flex-none"
            placeholder="颁发方"
            value={a.issuer}
            onChange={(e) => updateItem('awards', a.id, { issuer: e.target.value })}
          />
          <TextInput
            className="!w-20 flex-none"
            placeholder="2023.10"
            value={a.date}
            onChange={(e) => updateItem('awards', a.id, { date: e.target.value })}
          />
          <IconButton icon="trash" label="删除" onClick={() => removeItem('awards', a.id)} />
        </div>
      ))}
      <AddButton label="新增奖项" onClick={() => addItem('awards', newAward())} />
    </div>
  )
}

function CertificatesBody() {
  const items = useResumeStore((s) => s.data.certificates)
  const { addItem, updateItem, removeItem } = useResumeStore()
  return (
    <div className="space-y-1.5">
      {items.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center gap-1.5">
          <TextInput
            className="min-w-0 flex-1"
            placeholder="证书名称"
            value={c.name}
            onChange={(e) => updateItem('certificates', c.id, { name: e.target.value })}
          />
          <TextInput
            className="!w-24 flex-none"
            placeholder="颁发机构"
            value={c.issuer}
            onChange={(e) => updateItem('certificates', c.id, { issuer: e.target.value })}
          />
          <TextInput
            className="!w-20 flex-none"
            placeholder="2019.06"
            value={c.date}
            onChange={(e) => updateItem('certificates', c.id, { date: e.target.value })}
          />
          <IconButton icon="trash" label="删除" onClick={() => removeItem('certificates', c.id)} />
        </div>
      ))}
      <AddButton label="新增证书" onClick={() => addItem('certificates', newCertificate())} />
    </div>
  )
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-200 py-1.5 text-[11.5px] text-slate-500 transition-colors hover:border-accent/40 hover:bg-accent-soft/40 hover:text-accent-deep"
    >
      <Icon name="plus" className="h-3 w-3" />
      {label}
    </button>
  )
}

/* ------------------------- 组装 ------------------------- */
const COUNTS: Record<SectionKey, (d: ResumeData) => number> = {
  summary: (d) => (d.summary.trim() ? 1 : 0),
  education: (d) => d.education.length,
  experience: (d) => d.experience.length,
  projects: (d) => d.projects.length,
  skills: (d) => d.skills.length,
  awards: (d) => d.awards.length,
  certificates: (d) => d.certificates.length,
}

const BODIES: Record<SectionKey, ComponentType> = {
  summary: SummaryBody,
  education: EducationBody,
  experience: ExperienceBody,
  projects: ProjectsBody,
  skills: SkillsBody,
  awards: AwardsBody,
  certificates: CertificatesBody,
}

const ADDERS: Partial<Record<SectionKey, () => void>> = {
  education: () => useResumeStore.getState().addItem('education', newEducation()),
  experience: () => useResumeStore.getState().addItem('experience', newExperience()),
  projects: () => useResumeStore.getState().addItem('projects', newProject()),
  skills: () => useResumeStore.getState().addItem('skills', newSkillGroup()),
  awards: () => useResumeStore.getState().addItem('awards', newAward()),
  certificates: () => useResumeStore.getState().addItem('certificates', newCertificate()),
}

function SectionBody({ section }: { section: SectionKey }) {
  const Body = BODIES[section]
  return <Body />
}

export function ResumeForm() {
  const data = useResumeStore((s) => s.data)
  const order = useEffectiveOrder()
  const orderAuto = useResumeStore((s) => s.orderAuto)
  const setOrderAuto = useResumeStore((s) => s.setOrderAuto)
  const moveSection = useResumeStore((s) => s.moveSection)
  const { handlers, dragIndex, overIndex } = useDragList((f, t) => moveSection(f, t))

  return (
    <div className="space-y-2.5 pb-24">
      <BasicsForm />
      {order.map((key, i) => (
        <SectionCard
          key={key}
          sectionKey={key}
          index={i}
          count={COUNTS[key](data)}
          onAdd={ADDERS[key]}
          dragProps={handlers(i)}
          isDragging={dragIndex === i}
          isOver={overIndex === i}
        >
          <SectionBody section={key} />
        </SectionCard>
      ))}
      <div className="pt-1 text-center text-[10.5px] leading-relaxed text-slate-400">
        <p>
          拖拽左侧手柄可调整模块顺序，顺序会同步到预览与导出。
          {orderAuto ? (
            <span className="text-slate-400">
              （当前按工作年限自动排序：
              {order.indexOf('experience') < order.indexOf('education') ? '经历在前' : '教育在前'}）
            </span>
          ) : (
            <button
              onClick={() => setOrderAuto(true)}
              className="ml-1 text-accent hover:text-accent-deep"
            >
              恢复自动排序
            </button>
          )}
        </p>
        <p className="mt-1.5">所有内容只保存在你的浏览器本地，不会上传服务器。</p>
      </div>
    </div>
  )
}
