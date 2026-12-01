import { create } from 'zustand'

/**
 * 「自带 Key」的 AI 设置。
 * Key 只存在这台浏览器的 localStorage，不进入简历数据、不随 JSON 导出、不上传。
 */
const KEY_STORAGE = 'rv:ai-key'
const MODEL_STORAGE = 'rv:ai-model'

export const AI_MODELS = [
  { value: 'claude-haiku-4-5', label: 'Claude Haiku（快、便宜）' },
  { value: 'claude-sonnet-4-5', label: 'Claude Sonnet（更强，更贵）' },
] as const

function read(key: string, fallback = '') {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    /* 隐私模式下写入会失败，忽略即可 */
  }
}

interface AiState {
  key: string
  model: string
  setKey: (k: string) => void
  setModel: (m: string) => void
  clear: () => void
}

export const useAiStore = create<AiState>((set) => ({
  key: read(KEY_STORAGE),
  model: read(MODEL_STORAGE, AI_MODELS[0].value),
  setKey: (key) => {
    write(KEY_STORAGE, key.trim())
    set({ key: key.trim() })
  },
  setModel: (model) => {
    write(MODEL_STORAGE, model)
    set({ model })
  },
  clear: () => {
    write(KEY_STORAGE, '')
    set({ key: '' })
  },
}))

export const hasAiKey = () => !!useAiStore.getState().key
