import type { LLMConfig, LLMStyle } from '@/types'

export interface LLMService {
  id: string
  name: string
  style: LLMStyle
  /** Used when the user leaves the base URL empty. */
  baseUrl: string
  defaultModel?: string
}

export const SERVICES: LLMService[] = [
  { id: 'openai', name: 'OpenAI-compatible', style: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic-compatible', style: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-sonnet-5-6' },
]

export function getService(id: string): LLMService {
  return SERVICES.find(s => s.id === id) ?? SERVICES[0]
}

// Settings are kept per API type, so switching type never sends one key to the other's address.
interface ServiceSettings { apiKey?: string; model?: string; baseUrl?: string }
export interface LLMSettings { service: string; services: Record<string, ServiceSettings> }

const STORAGE_KEY = 'portforge_llm'

export function loadLLMSettings(): LLMSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '')
    if (typeof saved?.service === 'string' && saved.services) return saved
  } catch {
    // Missing or unreadable: start fresh.
  }
  return { service: SERVICES[0].id, services: {} }
}

export function saveLLMSettings(settings: LLMSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

export function clearLLMSettings(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function resolveConfig(settings: LLMSettings): LLMConfig {
  const service = getService(settings.service)
  const saved = settings.services[service.id] ?? {}
  return {
    style: service.style,
    baseUrl: (saved.baseUrl?.trim() || service.baseUrl).replace(/\/+$/, ''),
    model: (saved.model ?? service.defaultModel ?? '').trim(),
    apiKey: (saved.apiKey ?? '').trim(),
  }
}
