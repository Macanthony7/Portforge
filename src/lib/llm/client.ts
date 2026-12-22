import type { LLMConfig } from '@/types'
import { ADAPTERS, readSSE } from './providers'

// Requests go straight from this browser to the service the user picked. Portforge has no server.

function checkConfig(config: LLMConfig) {
  if (!config.apiKey && config.baseUrl.startsWith('https://')) {
    throw new Error('No API key set. Add yours in Settings → LLM Configuration.')
  }
}

async function request(config: LLMConfig, path: string, body?: unknown): Promise<Response> {
  let res: Response
  try {
    res = await fetch(config.baseUrl + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...ADAPTERS[config.style].headers(config.apiKey), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    // Browsers hide the reason, so name the likely ones.
    throw new Error(`Could not reach ${config.baseUrl}. Check your connection and the URL. Some services, such as NVIDIA and Moonshot, block calls from web pages; OpenRouter offers many of the same models.`)
  }
  if (res.ok) return res

  const text = await res.text().catch(() => '')
  let message = text.slice(0, 300)
  try {
    const parsed = JSON.parse(text)
    message = parsed?.error?.message ?? parsed?.message ?? message
  } catch {
    // Not JSON: keep the raw text.
  }
  throw new Error(`The AI service returned an error (${res.status}): ${message || 'no details given'}`)
}

function requireModel(config: LLMConfig) {
  if (!config.model) throw new Error('No model chosen. Pick one in Settings → LLM Configuration.')
}

export async function generateText(
  config: LLMConfig,
  prompt: string,
  onChunk: (chunk: string) => void,
): Promise<{ text: string; truncated: boolean }> {
  checkConfig(config)
  requireModel(config)
  const adapter = ADAPTERS[config.style]
  const res = await request(config, adapter.path, { ...adapter.body(config, prompt, 8192), stream: true })
  if (!res.body) throw new Error('The AI service sent an empty response.')

  let text = ''
  let truncated = false
  for await (const payload of readSSE(res.body)) {
    if (!payload || payload === '[DONE]') continue
    let data
    try { data = JSON.parse(payload) } catch { continue }
    if (data.error) throw new Error(data.error.message || 'The AI service stopped with an error.')
    const event = adapter.parse(data)
    truncated ||= !!event.truncated
    if (event.text) { text += event.text; onChunk(event.text) }
  }
  if (!text.trim()) throw new Error('The AI service returned no text. Try again or choose another model.')
  return { text, truncated }
}

export async function testConnection(config: LLMConfig): Promise<void> {
  checkConfig(config)
  requireModel(config)
  const adapter = ADAPTERS[config.style]
  await request(config, adapter.path, adapter.body(config, 'Say "connected" and nothing else.', 256))
}

export async function listModels(config: LLMConfig): Promise<string[]> {
  checkConfig(config)
  const data = await (await request(config, '/models')).json()
  // Google prefixes ids with "models/", which its chat endpoint does not need.
  return ((data?.data ?? []) as { id: string }[]).map(m => m.id.replace(/^models\//, '')).sort()
}
