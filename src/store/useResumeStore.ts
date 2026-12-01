import { useMemo } from 'react'
import { create } from 'zustand'
import type {
  AwardItem,
  CertificateItem,
  EducationItem,
  ExperienceItem,
  JobVersion,
  ProjectItem,
  ResumeData,
  SectionKey,
  SkillGroup,
  ThemeConfig,
} from '@/types/resume'
import { emptyResume, sampleResume, sampleResumeEn } from '@/lib/sampleData'
import { idbGet, idbSet } from '@/lib/storage'
import { normalizeResume } from '@/lib/normalize'
import { recalcJob } from '@/lib/jd'
import { resolveSectionOrder } from '@/lib/order'
import { uid } from '@/lib/utils'

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'summary',
  'education',
  'experience',
  'projects',
  'skills',
  'awards',
  'certificates',
]

export const DEFAULT_THEME: ThemeConfig = {
  accent: '#4f46e5',
  fontSize: 10.5,
  lineHeight: 1.55,
  margin: 14,
  sectionGap: 14,
  fontFamily: 'auto',
  compact: false,
  fitScale: 1,
  accentCustom: false,
}

type ListKey = 'education' | 'experience' | 'projects' | 'skills' | 'awards' | 'certificates'

export type ViewKey = 'editor' | 'templates' | 'jobs' | 'batch' | 'settings'

export interface PersistShape {
  data: ResumeData
  theme: ThemeConfig
  templateId: string
  sectionOrder: SectionKey[]
  /** 是否允许按工作年限自动排序（用户手动拖拽后置为 false） */
  orderAuto: boolean
  jobs: JobVersion[]
  activeJobId: string | null
  collapsed: Record<string, boolean>
  view: ViewKey
}

interface StoreState extends PersistShape {
  hydrated: boolean
  savedAt: number | null
  saving: boolean
  /** 预览层回报的版面信息（页数 / 压到一页所需系数），不持久化 */
  layoutInfo: { pages: number; fitScale: number }
  setLayoutInfo: (info: { pages: number; fitScale: number }) => void

  hydrate: () => Promise<void>
  setView: (v: ViewKey) => void
  setBasics: (patch: Partial<ResumeData['basics']>) => void
  setSummary: (text: string) => void
  setLanguage: (lang: 'zh' | 'en') => void
  addItem: <K extends ListKey>(key: K, item: ResumeData[K][number]) => void
  updateItem: <K extends ListKey>(key: K, id: string, patch: Partial<ResumeData[K][number]>) => void
  removeItem: (key: ListKey, id: string) => void
  moveItem: (key: ListKey, from: number, to: number) => void
  addBullet: (parent: 'experience' | 'projects', parentId: string, bullet?: { text: string; tags: string[] }) => void
  updateBullet: (
    parent: 'experience' | 'projects',
    parentId: string,
    bulletId: string,
    patch: { text?: string; tags?: string[] },
  ) => void
  removeBullet: (parent: 'experience' | 'projects', parentId: string, bulletId: string) => void
  moveBullet: (parent: 'experience' | 'projects', parentId: string, from: number, to: number) => void
  setSectionOrder: (order: SectionKey[]) => void
  setOrderAuto: (auto: boolean) => void
  moveSection: (from: number, to: number) => void
  toggleCollapsed: (key: string) => void
  setTemplate: (id: string, accent?: string) => void
  setTheme: (patch: Partial<ThemeConfig>) => void
  addJob: (job: JobVersion) => void
  updateJob: (id: string, patch: Partial<JobVersion>) => void
  removeJob: (id: string) => void
  setActiveJob: (id: string | null) => void
  importData: (raw: unknown) => void
  clearAll: () => void
  loadSample: () => void
  loadSampleEn: () => void
}

const PERSIST_KEY = 'workspace-v1'

function move<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const next = list.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export const useResumeStore = create<StoreState>((set) => ({
  data: emptyResume(),
  theme: DEFAULT_THEME,
  templateId: 'classic',
  sectionOrder: DEFAULT_SECTION_ORDER,
  orderAuto: true,
  jobs: [],
  activeJobId: null,
  collapsed: {},
  view: 'editor',
  hydrated: false,
  savedAt: null,
  saving: false,
  layoutInfo: { pages: 1, fitScale: 1 },

  setLayoutInfo: (layoutInfo) => set({ layoutInfo }),

  hydrate: async () => {
    const saved = await idbGet<Partial<PersistShape>>(PERSIST_KEY)
    if (saved && saved.data) {
      const order = Array.isArray(saved.sectionOrder) && saved.sectionOrder.length
        ? saved.sectionOrder
        : DEFAULT_SECTION_ORDER
      set({
        data: normalizeResume(saved.data),
        theme: { ...DEFAULT_THEME, ...(saved.theme ?? {}) },
        templateId: saved.templateId ?? 'classic',
        sectionOrder: order,
        orderAuto: saved.orderAuto ?? true,
        jobs: Array.isArray(saved.jobs) ? saved.jobs : [],
        activeJobId: saved.activeJobId ?? null,
        collapsed: saved.collapsed ?? {},
        hydrated: true,
      })
    } else {
      set({ hydrated: true })
    }
  },

  setView: (view) => set({ view }),

  setBasics: (patch) =>
    set((s) => ({ data: { ...s.data, basics: { ...s.data.basics, ...patch } } })),

  setSummary: (summary) => set((s) => ({ data: { ...s.data, summary } })),

  setLanguage: (language) =>
    set((s) => ({ data: { ...s.data, meta: { ...s.data.meta, language } } })),

  addItem: (key, item) =>
    set((s) => ({ data: { ...s.data, [key]: [...(s.data[key] as unknown[]), item] } })),

  updateItem: (key, id, patch) =>
    set((s) => ({
      data: {
        ...s.data,
        [key]: (s.data[key] as Array<{ id: string }>).map((it) =>
          it.id === id ? { ...it, ...patch } : it,
        ),
      },
    })),

  removeItem: (key, id) =>
    set((s) => ({
      data: {
        ...s.data,
        [key]: (s.data[key] as Array<{ id: string }>).filter((it) => it.id !== id),
      },
    })),

  moveItem: (key, from, to) =>
    set((s) => ({
      data: { ...s.data, [key]: move(s.data[key] as unknown[], from, to) },
    })),

  addBullet: (parent, parentId, bullet) =>
    set((s) => ({
      data: {
        ...s.data,
        [parent]: (s.data[parent] as Array<{ id: string; bullets: unknown[] }>).map((it) =>
          it.id === parentId
            ? {
                ...it,
                bullets: [
                  ...it.bullets,
                  { id: uid('b'), text: bullet?.text ?? '', tags: bullet?.tags ?? [] },
                ],
              }
            : it,
        ),
      },
    })),

  updateBullet: (parent, parentId, bulletId, patch) =>
    set((s) => ({
      data: {
        ...s.data,
        [parent]: (
          s.data[parent] as Array<{ id: string; bullets: Array<{ id: string; text: string; tags: string[] }> }>
        ).map((it) =>
          it.id === parentId
            ? {
                ...it,
                bullets: it.bullets.map((b) => (b.id === bulletId ? { ...b, ...patch } : b)),
              }
            : it,
        ),
      },
    })),

  removeBullet: (parent, parentId, bulletId) =>
    set((s) => ({
      data: {
        ...s.data,
        [parent]: (
          s.data[parent] as Array<{ id: string; bullets: Array<{ id: string }> }>
        ).map((it) =>
          it.id === parentId ? { ...it, bullets: it.bullets.filter((b) => b.id !== bulletId) } : it,
        ),
      },
    })),

  moveBullet: (parent, parentId, from, to) =>
    set((s) => ({
      data: {
        ...s.data,
        [parent]: (
          s.data[parent] as Array<{ id: string; bullets: unknown[] }>
        ).map((it) =>
          it.id === parentId ? { ...it, bullets: move(it.bullets, from, to) } : it,
        ),
      },
    })),

  setSectionOrder: (sectionOrder) => set({ sectionOrder, orderAuto: false }),

  setOrderAuto: (orderAuto) => set({ orderAuto }),

  // 拖拽即视为手动覆盖：先按当前生效顺序取整，再落成用户顺序
  moveSection: (from, to) =>
    set((s) => ({
      sectionOrder: move(resolveSectionOrder(s.sectionOrder, s.data, s.orderAuto), from, to),
      orderAuto: false,
    })),

  toggleCollapsed: (key) =>
    set((s) => ({ collapsed: { ...s.collapsed, [key]: !s.collapsed[key] } })),

  setTemplate: (templateId, accent) =>
    set((s) => ({
      templateId,
      theme: accent && !s.theme.accentCustom ? { ...s.theme, accent } : s.theme,
    })),

  setTheme: (patch) =>
    set((s) => ({
      theme: {
        ...s.theme,
        ...patch,
        accentCustom:
          patch.accentCustom !== undefined ? patch.accentCustom : patch.accent ? true : s.theme.accentCustom,
      },
    })),

  addJob: (job) => set((s) => ({ jobs: [...s.jobs, job], activeJobId: job.id })),

  updateJob: (id, patch) =>
    set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),

  removeJob: (id) =>
    set((s) => ({
      jobs: s.jobs.filter((j) => j.id !== id),
      activeJobId: s.activeJobId === id ? null : s.activeJobId,
    })),

  setActiveJob: (activeJobId) => set({ activeJobId }),

  importData: (raw) => set({ data: normalizeResume(raw) }),

  clearAll: () => set({ data: emptyResume(), jobs: [], activeJobId: null }),

  loadSample: () => {
    const data = sampleResume()
    set((s) => ({ data, jobs: s.jobs.map((j) => recalcJob(j, data)) }))
  },

  loadSampleEn: () => {
    const data = sampleResumeEn()
    set((s) => ({ data, jobs: s.jobs.map((j) => recalcJob(j, data)) }))
  },
}))

/** 首次载入 */
void useResumeStore.getState().hydrate()

let saveTimer: ReturnType<typeof setTimeout> | null = null
let lastPayload = ''

function scheduleSave() {
  const s = useResumeStore.getState()
  const payload: PersistShape = {
    data: s.data,
    theme: s.theme,
    templateId: s.templateId,
    sectionOrder: s.sectionOrder,
    orderAuto: s.orderAuto,
    jobs: s.jobs,
    activeJobId: s.activeJobId,
    collapsed: s.collapsed,
    view: s.view,
  }
  const serialized = JSON.stringify(payload)
  if (serialized === lastPayload) return
  lastPayload = serialized
  useResumeStore.setState({ saving: true })
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(async () => {
    await idbSet(PERSIST_KEY, payload)
    useResumeStore.setState({ saving: false, savedAt: Date.now() })
  }, 450)
}

useResumeStore.subscribe((state, prev) => {
  if (!state.hydrated) return
  const changed =
    state.data !== prev.data ||
    state.theme !== prev.theme ||
    state.templateId !== prev.templateId ||
    state.sectionOrder !== prev.sectionOrder ||
    state.orderAuto !== prev.orderAuto ||
    state.jobs !== prev.jobs ||
    state.activeJobId !== prev.activeJobId ||
    state.collapsed !== prev.collapsed ||
    state.view !== prev.view
  if (changed) scheduleSave()
})

/* ---------- 常用工厂 ---------- */

export const newEducation = (): EducationItem => ({
  id: uid('edu'),
  school: '',
  degree: '',
  major: '',
  start: '',
  end: '',
  highlights: [],
})

export const newExperience = (): ExperienceItem => ({
  id: uid('exp'),
  company: '',
  role: '',
  location: '',
  start: '',
  end: '',
  bullets: [{ id: uid('b'), text: '', tags: [] }],
})

export const newProject = (): ProjectItem => ({
  id: uid('prj'),
  name: '',
  role: '',
  stack: [],
  start: '',
  end: '',
  bullets: [{ id: uid('b'), text: '', tags: [] }],
  link: '',
})

export const newSkillGroup = (): SkillGroup => ({ id: uid('sk'), group: '', items: [] })

export const newAward = (): AwardItem => ({ id: uid('aw'), title: '', issuer: '', date: '' })

export const newCertificate = (): CertificateItem => ({ id: uid('cer'), name: '', issuer: '', date: '' })



/** 生效的章节顺序（社招经历在前、应届教育在前，可被手动覆盖） */
export function useEffectiveOrder(): SectionKey[] {
  const order = useResumeStore((s) => s.sectionOrder)
  const auto = useResumeStore((s) => s.orderAuto)
  const data = useResumeStore((s) => s.data)
  return useMemo(() => resolveSectionOrder(order, data, auto), [order, data, auto])
}
