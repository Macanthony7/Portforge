'use client'
import { useState, useEffect } from 'react'
import { SERVICES, getService, loadLLMSettings, saveLLMSettings, clearLLMSettings, resolveConfig, type LLMSettings } from '@/lib/llm/config'
import { listModels, testConnection } from '@/lib/llm/client'
import { DESIGN_THEMES, getDefaultTheme, setDefaultTheme } from '@/lib/templates'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'llm' | 'preferences' | 'about'>('llm')
  const [settings, setSettings] = useState<LLMSettings>({ service: SERVICES[0].id, services: {} })
  const [models, setModels] = useState<string[]>([])
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'success' | 'error'; message?: string }>({ kind: 'idle' })
  const [theme, setTheme] = useState('')

  useEffect(() => {
    setSettings(loadLLMSettings())
    setTheme(getDefaultTheme())
  }, [])

  const service = getService(settings.service)
  const config = resolveConfig(settings)

  function update(next: LLMSettings) {
    setSettings(next)
    saveLLMSettings(next)
    setStatus({ kind: 'idle' })
  }

  function updateService(patch: { apiKey?: string; model?: string; baseUrl?: string }) {
    update({ ...settings, services: { ...settings.services, [service.id]: { ...settings.services[service.id], ...patch } } })
  }

  async function run(action: () => Promise<string>) {
    setStatus({ kind: 'busy' })
    try {
      setStatus({ kind: 'success', message: await action() })
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Something went wrong' })
    }
  }

  const handleTest = () => run(async () => { await testConnection(config); return 'Connected' })
  const handleLoadModels = () => run(async () => {
    const found = await listModels(config)
    setModels(found)
    return `${found.length} models found. Click the Model box to choose one.`
  })

  function handleClear() {
    if (!confirm('Remove all saved API keys and AI settings from this browser?')) return
    clearLLMSettings()
    setModels([])
    setSettings(loadLLMSettings())
    setStatus({ kind: 'idle' })
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-semibold mb-8 text-white">Settings</h1>

      <div className="flex items-center gap-1 mb-8 border-b border-white/5">
        {[
          { id: 'llm' as const, label: 'LLM Configuration' },
          { id: 'preferences' as const, label: 'Preferences' },
          { id: 'about' as const, label: 'About' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-all ${
              activeTab === tab.id ? 'border-forge-purple text-white' : 'border-transparent text-white/40 hover:text-white/60'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'llm' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="llm-service" className="forge-label block mb-2">API type</label>
              <select id="llm-service" value={service.id} className="forge-input"
                onChange={e => { setModels([]); update({ ...settings, service: e.target.value }) }}>
                {SERVICES.map(s => <option key={s.id} value={s.id} className="bg-forge-navy text-white">{s.name}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="llm-base-url" className="forge-label block mb-2">Base URL (optional)</label>
              <input id="llm-base-url" type="url" value={settings.services[service.id]?.baseUrl ?? ''}
                onChange={e => updateService({ baseUrl: e.target.value })}
                placeholder={service.baseUrl} className="forge-input" />
              <p className="text-xs text-white/40 mt-1">
                Leave empty for {service.style === 'openai' ? 'OpenAI' : 'Anthropic'}, or enter any compatible service. It must allow calls from web pages (CORS); NVIDIA and Moonshot do not.
              </p>
            </div>

            <div>
              <label htmlFor="llm-key" className="forge-label block mb-2">API key</label>
              <input id="llm-key" type="password" autoComplete="off" value={settings.services[service.id]?.apiKey ?? ''}
                onChange={e => updateService({ apiKey: e.target.value })}
                placeholder="Paste your key" className="forge-input" />
              <p className="text-xs text-white/40 mt-1">
                Saved in this browser and sent only to {config.baseUrl}. Portforge has no server to send it to.
              </p>
            </div>

            <div>
              <label htmlFor="llm-model" className="forge-label block mb-2">Model</label>
              <div className="flex gap-2">
                <input id="llm-model" list="model-suggestions" value={settings.services[service.id]?.model ?? service.defaultModel ?? ''}
                  onChange={e => updateService({ model: e.target.value })}
                  placeholder="Enter a model id, or load the list" className="forge-input" />
                <button onClick={handleLoadModels} disabled={status.kind === 'busy'} className="forge-btn-secondary shrink-0">Load models</button>
              </div>
              <datalist id="model-suggestions">{models.map(m => <option key={m} value={m} />)}</datalist>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button onClick={handleTest} disabled={status.kind === 'busy'} className="forge-btn-primary shrink-0">
                {status.kind === 'busy' ? 'Working…' : 'Test connection'}
              </button>
              <p role="status" className={`text-sm ${status.kind === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>{status.message}</p>
            </div>
          </div>

          <div className="border-t border-white/5 pt-6 space-y-3">
            <p className="text-xs text-white/40">
              Changes save as you type. On a shared computer, clear your keys when you finish, and set a spending limit with your AI service.
            </p>
            <button onClick={handleClear} className="text-sm text-red-400 hover:text-red-300 transition-colors">Clear all saved API keys</button>
          </div>
        </div>
      )}

      {activeTab === 'preferences' && (
        <div className="space-y-6">
          <div>
            <h2 className="forge-label block mb-2">Report theme for new projects</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DESIGN_THEMES.map(t => (
                <button key={t.id} aria-pressed={theme === t.id} onClick={() => { setTheme(t.id); setDefaultTheme(t.id) }}
                  className={`p-4 rounded-xl border text-left transition-all ${theme === t.id ? 'border-forge-purple bg-forge-purple/10' : 'border-white/10 hover:border-white/20'}`}>
                  <h3 className="text-sm font-medium mb-1 text-white">{t.name}</h3>
                  <p className="text-xs text-white/40">{t.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/5 pt-6">
            <label className="forge-label block mb-2">Data Management</label>
            <p className="text-sm text-white/40 mb-3">All project data is stored in this browser via IndexedDB.</p>
            <div className="p-4 bg-white/5 rounded-lg border border-white/10">
              <p className="text-xs text-white/30">No cloud sync. Your projects stay on this device.</p>
            </div>
          </div>
        </div>
      )
      }

      {activeTab === 'about' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-forge-purple rounded-lg flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 14 14" fill="none">
                <rect x="1" y="1" width="5" height="7" rx="1" fill="#EEEDFE"/>
                <rect x="8" y="1" width="5" height="4" rx="1" fill="#AFA9EC"/>
                <rect x="1" y="10" width="5" height="3" rx="1" fill="#AFA9EC"/>
                <rect x="8" y="7" width="5" height="6" rx="1" fill="#EEEDFE"/>
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Portforge Cyber</h2>
              <p className="text-sm text-white/40">Version 0.3.0 — Local-first edition</p>
            </div>
          </div>

          <p className="text-sm text-white/60 leading-relaxed">
            Portforge Cyber is an open-source security documentation platform for penetration testers,
            students, and security professionals. Generate professional pentest reports, CTF write-ups,
            and lab documentation with multi-model LLM support.
          </p>

          <div className="border-t border-white/5 pt-6 space-y-3">
            <h3 className="text-sm font-medium text-white">Links</h3>
            <div className="space-y-2">
              <a href="https://github.com/Macanthony7/Portforge" target="_blank" rel="noopener noreferrer" className="text-sm text-forge-lilac hover:text-white transition-colors block">GitHub Repository</a>
              <a href="https://github.com/Macanthony7/Portforge/tree/main/docs" target="_blank" rel="noopener noreferrer" className="text-sm text-forge-lilac hover:text-white transition-colors block">Documentation</a>
            </div>
          </div>

          <div className="p-4 bg-white/5 rounded-lg border border-white/10">
            <p className="text-xs text-white/30">Projects and API keys are stored in this browser. Portforge has no server.</p>
          </div>
        </div>
      )
      }
    </div>
  )
}
