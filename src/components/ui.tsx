import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { create } from 'zustand'
import { cx, uid } from '@/lib/utils'

/* ------------------------------ 图标 ------------------------------ */
const PATHS: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5',
  drag: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  chevron: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  upload: 'M12 21V9M7 13l5-5 5 5M4 3h16',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M20 6L9 17l-5-5',
  sparkles: 'M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8zM19 15l.9 2.2L22 18l-2.1.8L19 21l-.9-2.2L16 18l2.1-.8z',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  layout: 'M3 4h18v16H3zM3 10h18M9 10v10',
  briefcase: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  save: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7',
  alert: 'M12 3l9 16H3zM12 9v5M12 17h.01',
  refresh: 'M21 12a9 9 0 11-3-6.7M21 4v5h-5',
  copy: 'M9 9h11v11H9zM4 15V4h11',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 17a5 5 0 100-10 5 5 0 000 10zM12 13a1 1 0 100-2 1 1 0 000 2z',
  print: 'M7 8V3h10v5M7 18H5V8h14v10h-2M7 14h10v7H7z',
  zip: 'M6 3h12v18H6zM12 3v4M12 9v2M12 13v2M11 20h2',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
}

export function Icon({ name, className = 'h-4 w-4' }: { name: keyof typeof PATHS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PATHS[name] ?? ''} />
    </svg>
  )
}

/* ------------------------------ 按钮 ------------------------------ */
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  icon?: string
  loading?: boolean
}

export function Button({ variant = 'secondary', size = 'md', icon, loading, className, children, ...rest }: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap'
  const sizes = { sm: 'h-7 px-2.5 text-xs', md: 'h-9 px-3.5 text-[13px]', lg: 'h-11 px-5 text-sm' }
  const variants = {
    primary: 'bg-accent text-white hover:bg-accent-deep shadow-sm',
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50',
    ghost: 'text-slate-600 hover:bg-slate-100',
    danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
    dark: 'bg-slate-900 text-white hover:bg-slate-800',
  }
  return (
    <button className={cx(base, sizes[size], variants[variant], className)} {...rest}>
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon && <Icon name={icon} className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      )}
      {children}
    </button>
  )
}

export function IconButton({
  icon,
  label,
  className,
  active,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; active?: boolean }) {
  return (
    <button
      title={label}
      aria-label={label}
      className={cx(
        'inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40',
        active && 'bg-accent-soft text-accent-deep',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className="h-3.5 w-3.5" />
    </button>
  )
}

/* ------------------------------ 表单 ------------------------------ */
export function Field({
  label,
  hint,
  required,
  children,
  className,
}: {
  label?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cx('block', className)}>
      {label && (
        <span className="mb-1 flex items-baseline gap-1 text-[11px] font-medium text-slate-500">
          {label}
          {required && <span className="text-rose-500">*</span>}
          {hint && <span className="ml-auto text-[10px] font-normal text-slate-400">{hint}</span>}
        </span>
      )}
      {children}
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition-shadow focus:border-accent/60 focus:ring-2 focus:ring-accent/12'

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ className, ...rest }, ref) {
    return <input ref={ref} className={cx(inputCls, className)} {...rest} />
  },
)

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ className, rows = 3, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cx(inputCls, 'resize-y leading-relaxed', className)} {...rest} />
  },
)

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
}) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative mt-0.5 h-5 w-9 flex-none rounded-full transition-colors',
          checked ? 'bg-accent' : 'bg-slate-200',
        )}
      >
        <span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all"
          style={{ left: checked ? 18 : 2 }}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-[13px] font-medium text-slate-700">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{description}</span>}
      </label>
    </div>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[11px] font-medium text-slate-500">{label}</span>
        <span className="font-mono text-[11px] text-slate-600">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-accent [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow"
      />
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors',
            value === o.value ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** 标签输入：回车 / 逗号添加，退格删除 */
export function TagInput({
  value,
  onChange,
  placeholder = '输入后回车',
  className,
}: {
  value: string[]
  onChange: (v: string[]) => void
  placeholder?: string
  className?: string
}) {
  const [draft, setDraft] = useState('')
  const commit = (raw: string) => {
    const parts = raw
      .split(/[,，、;；]/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (!parts.length) return
    const next = [...value]
    for (const p of parts) if (!next.includes(p)) next.push(p)
    onChange(next)
    setDraft('')
  }
  return (
    <div
      className={cx(
        'flex min-h-8 flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-1 focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/12',
        className,
      )}
    >
      {value.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] text-accent-deep"
        >
          {t}
          <button
            onClick={() => onChange(value.filter((x) => x !== t))}
            className="text-accent-deep/50 hover:text-accent-deep"
            aria-label={`移除 ${t}`}
          >
            <Icon name="close" className="h-2.5 w-2.5" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
            e.preventDefault()
            commit(draft)
          } else if (e.key === 'Backspace' && !draft && value.length) {
            onChange(value.slice(0, -1))
          }
        }}
        onBlur={() => commit(draft)}
        placeholder={value.length ? '' : placeholder}
        className="min-w-16 flex-1 bg-transparent px-1 text-[12px] text-slate-800 outline-none placeholder:text-slate-400"
      />
    </div>
  )
}

/* ------------------------------ 弹层 ------------------------------ */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  width?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative w-full overflow-hidden rounded-xl bg-white shadow-2xl', width)}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h3 className="text-[14px] font-semibold text-slate-800">{title}</h3>
          <IconButton icon="close" label="关闭" onClick={onClose} />
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/* ------------------------------ Toast ------------------------------ */
interface ToastItem {
  id: string
  text: string
  kind: 'ok' | 'err' | 'info'
}
const useToastStore = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, 'id'>) => void; drop: (id: string) => void }>(
  (set) => ({
    items: [],
    push: (t) => {
      const id = uid('t')
      set((s) => ({ items: [...s.items, { ...t, id }] }))
      setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 3600)
    },
    drop: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
  }),
)

export const toast = {
  ok: (text: string) => useToastStore.getState().push({ text, kind: 'ok' }),
  err: (text: string) => useToastStore.getState().push({ text, kind: 'err' }),
  info: (text: string) => useToastStore.getState().push({ text, kind: 'info' }),
}

export function Toaster() {
  const items = useToastStore((s) => s.items)
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className={cx(
            'pointer-events-auto flex animate-fade-up items-center gap-2 rounded-lg px-3.5 py-2 text-[12.5px] shadow-lg',
            t.kind === 'ok' && 'bg-slate-900 text-white',
            t.kind === 'err' && 'bg-rose-600 text-white',
            t.kind === 'info' && 'bg-white text-slate-700 ring-1 ring-slate-200',
          )}
        >
          {t.kind === 'ok' && <Icon name="check" className="h-3.5 w-3.5" />}
          {t.kind === 'err' && <Icon name="alert" className="h-3.5 w-3.5" />}
          {t.text}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------ 折叠 ------------------------------ */
export function Collapse({
  open,
  children,
}: {
  open: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | 'auto'>(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (open) {
      setHeight(el.scrollHeight)
      const t = setTimeout(() => setHeight('auto'), 220)
      return () => clearTimeout(t)
    }
    setHeight(el.scrollHeight)
    const raf = requestAnimationFrame(() => setHeight(0))
    return () => cancelAnimationFrame(raf)
  }, [open])

  return (
    <div
      style={{ height, overflow: 'hidden', transition: 'height .22s ease' }}
      className={cx(!open && 'pointer-events-none')}
    >
      <div ref={ref}>{children}</div>
    </div>
  )
}

/* ------------------------------ 拖拽列表 ------------------------------ */
export interface DragHandleProps {
  draggable: boolean
  onDragStart: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: () => void
  onDrop: (e: React.DragEvent) => void
  onDragEnd: () => void
}

export function useDragList(onReorder: (from: number, to: number) => void) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const handlers = (index: number): DragHandleProps => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      setDragIndex(index)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', String(index))
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (overIndex !== index) setOverIndex(index)
    },
    onDragLeave: () => setOverIndex((v) => (v === index ? null : v)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      const from = dragIndex ?? Number(e.dataTransfer.getData('text/plain'))
      if (Number.isFinite(from) && from !== index) onReorder(from, index)
      setDragIndex(null)
      setOverIndex(null)
    },
    onDragEnd: () => {
      setDragIndex(null)
      setOverIndex(null)
    },
  })

  return { dragIndex, overIndex, handlers }
}

/* ------------------------------ 空态 ------------------------------ */
export function Empty({ icon = 'file', title, hint, action }: { icon?: string; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-400 ring-1 ring-slate-200">
        <Icon name={icon} className="h-4 w-4" />
      </div>
      <p className="text-[13px] font-medium text-slate-700">{title}</p>
      {hint && <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-slate-400">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

