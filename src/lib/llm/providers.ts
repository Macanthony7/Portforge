import type { LLMConfig, LLMStyle } from '@/types'

export interface StreamEvent {
  text: string
  /** The model hit its output limit, so the document is cut short. */
  truncated?: boolean
}

interface Adapter {
  path: string
  headers: (apiKey: string) => Record<string, string>
  body: (config: LLMConfig, prompt: string, maxTokens: number) => Record<string, unknown>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parse: (data: any) => StreamEvent
}

export const ADAPTERS: Record<LLMStyle, Adapter> = {
  anthropic: {
    path: '/messages',
    headers: apiKey => ({
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      // Required by Anthropic for calls made from a web page with the user's own key.
      'anthropic-dangerous-direct-browser-access': 'true',
    }),
    body: ({ model }, prompt, maxTokens) => ({
      model,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
    parse: data => ({ text: data.delta?.text || '', truncated: data.delta?.stop_reason === 'max_tokens' }),
  },
  openai: {
    path: '/chat/completions',
    // Local servers often need no key at all.
    headers: (apiKey): Record<string, string> => (apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    body: ({ model, baseUrl }, prompt, maxTokens) => ({
      model,
      // OpenAI's newer models reject max_tokens; most compatible services only know max_tokens.
      [baseUrl.startsWith('https://api.openai.com') ? 'max_completion_tokens' : 'max_tokens']: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
    parse: data => ({
      text: data.choices?.[0]?.delta?.content || '',
      truncated: data.choices?.[0]?.finish_reason === 'length',
    }),
  },
}

/** Yields each `data:` payload. Network chunks can end mid-line or mid-character, so partial lines are held back. */
export async function* readSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    buffer += done ? decoder.decode() + '\n' : decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.startsWith('data:')) yield line.slice(5).trim()
    }
    if (done) return
  }
}
