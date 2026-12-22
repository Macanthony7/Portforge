'use client'
import { Suspense, useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { getProjectById, updateProject, updateContent } from '@/lib/db'
import { getTemplateById, DESIGN_THEMES } from '@/lib/templates'
import { generateText } from '@/lib/llm/client'
import { loadLLMSettings, resolveConfig } from '@/lib/llm/config'
import { buildDocumentPrompt, buildRegeneratePrompt, parseFindings } from '@/lib/prompts'
import { slugify } from '@/lib/utils'
import { CVSSTableInput } from '@/components/editor/cvss-table-input'
import { MarkdownEditor } from '@/components/ui/markdown-editor'
import { MarkdownRenderer } from '@/components/ui/markdown-renderer'
import type { Project, Template, QuestionSchema } from '@/types'

type Stage = 'loading' | 'questionnaire' | 'generating' | 'reviewing'

// useSearchParams needs a Suspense boundary in a static export.
export default function ProjectPage() {
  return <Suspense><ProjectEditor /></Suspense>
}

function ProjectEditor() {
  const id = useSearchParams().get('id') ?? ''
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [template, setTemplate] = useState<Template | null>(null)
  const [stage, setStage] = useState<Stage>('loading')
  const [currentQ, setCurrentQ] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [streamed, setStreamed] = useState('')
  const [doc, setDoc] = useState('')
  const [rewriteMode, setRewriteMode] = useState(false)
  const [rewriteFeedback, setRewriteFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const proj = await getProjectById(id)
      const tmpl = proj && getTemplateById(proj.template_id)
      if (!proj || !tmpl) { router.push('/dashboard'); return }
      setProject(proj)
      setTemplate(tmpl)
      setAnswers(proj.content.answers ?? {})
      setCurrentQ(Math.min(proj.content.currentQ ?? 0, tmpl.question_schema.length - 1))
      const saved = proj.content.edited || proj.content.generated || ''
      setDoc(saved)
      setStage(saved ? 'reviewing' : 'questionnaire')
    }
    load().catch(showSaveError)
  }, [id, router])

  function showSaveError() {
    setError('This browser could not open or save your project. Private windows and full disks can block storage.')
  }

  const questions = template?.question_schema || []
  const currentQuestion: QuestionSchema | undefined = questions[currentQ]
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] ?? '' : ''
  const progress = questions.length > 0 ? Math.round((currentQ / questions.length) * 100) : 0

  function saveAnswer(value: string) {
    const next = { ...answers, [currentQuestion!.id]: value }
    setAnswers(next)
    updateContent(id, { answers: next }).catch(showSaveError)
  }

  function goTo(index: number) {
    if (index >= questions.length) {
      runAI(buildDocumentPrompt(template!, answers), 'questionnaire')
      return
    }
    setCurrentQ(index)
    updateContent(id, { currentQ: index }).catch(showSaveError)
  }

  function saveEdited(content: string) {
    setDoc(content)
    updateContent(id, { edited: content }, { status: 'complete' }).catch(showSaveError)
  }

  /** Nothing already saved is touched until the whole reply has arrived. */
  async function runAI(prompt: string, stageOnError: Stage) {
    setStage('generating')
    setStreamed('')
    setError('')
    try {
      const result = await generateText(resolveConfig(loadLLMSettings()), prompt, chunk => setStreamed(prev => prev + chunk))
      await updateContent(id, { generated: result.text, edited: result.text }, { status: 'complete' })
      setDoc(result.text)
      setRewriteMode(false)
      setRewriteFeedback('')
      setStage('reviewing')
      if (result.truncated) setError('The AI hit its length limit, so the end of this document is missing. Finish it by hand, or use Rewrite to ask for a shorter version.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
      setStage(stageOnError)
    }
  }

  function changeTheme(design_theme: string) {
    setProject({ ...project!, design_theme })
    updateProject(id, { design_theme }).catch(showSaveError)
  }

  const markExported = () => updateProject(id, { status: 'exported' }).catch(showSaveError)

  function handleExportMd() {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([doc], { type: 'text/markdown' })),
      download: `${slugify(project!.title) || 'report'}.md`,
    })
    a.click()
    URL.revokeObjectURL(a.href)
    markExported()
  }

  function handleExportPdf() {
    // The browser suggests the page title as the PDF's file name.
    const pageTitle = document.title
    document.title = project!.title
    window.addEventListener('afterprint', () => { document.title = pageTitle }, { once: true })
    window.print()
    markExported()
  }

  if (stage === 'loading' || !project || !template) {
    if (error) return <p role="alert" className="p-8 text-sm text-red-400">{error}</p>
    return <div className="flex items-center justify-center h-screen"><div className="w-6 h-6 border-2 border-forge-purple/30 border-t-forge-purple rounded-full animate-spin"/></div>
  }

  const pageColor = DESIGN_THEMES.find(t => t.id === project.design_theme)?.preview_colors[0]

  return (
    <>
    <div className="min-h-screen flex flex-col print:hidden">
      {/* Topbar */}
      <header className="flex flex-wrap gap-3 items-center justify-between px-6 py-4 border-b border-white/5 shrink-0 bg-transparent">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push('/dashboard')} aria-label="Back to dashboard" className="text-white/40 hover:text-white transition-colors">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </button>
          <div>
            <h1 className="text-sm font-medium text-white">{project.title}</h1>
            <p className="text-xs text-white/30">Cybersecurity · {template.name}</p>
          </div>
        </div>
        {stage === 'reviewing' && (
          <div className="flex items-center gap-2">
            <select aria-label="Report theme" value={project.design_theme} onChange={e => changeTheme(e.target.value)} className="forge-input text-xs w-auto!">
              {DESIGN_THEMES.map(t => <option key={t.id} value={t.id} className="bg-forge-navy text-white">{t.name}</option>)}
            </select>
            <button onClick={() => setRewriteMode(true)} className="forge-btn-secondary text-xs py-2 whitespace-nowrap">✦ Rewrite</button>
            <button onClick={handleExportMd} className="forge-btn-secondary text-xs py-2 whitespace-nowrap">↓ Markdown</button>
            <button onClick={handleExportPdf} className="forge-btn-secondary text-xs py-2 whitespace-nowrap">↓ PDF</button>
          </div>
        )}
      </header>

      {/* Error */}
      {error && (
        <div role="alert" className="bg-red-950/40 border border-red-900/40 text-red-400 text-sm px-4 py-3 mx-6 mt-4 rounded-lg">
          {error}
        </div>
      )}

      {/* Questionnaire */}
      {stage === 'questionnaire' && currentQuestion && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 max-w-2xl mx-auto w-full">
          <div className="w-full mb-8">
            <div className="flex justify-between text-xs text-white/30 mb-2">
              <span>{currentQuestion.section}</span>
              <span>{currentQ + 1} / {questions.length}</span>
            </div>
            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-forge-purple rounded-full transition-all duration-500" style={{ width: `${progress}%` }}/>
            </div>
          </div>
          <div className="w-full animate-fade-in">
            <h2 className="text-xl font-medium mb-2 text-white">{currentQuestion.question}</h2>
            {currentQuestion.hint && <p className="text-sm text-white/40 mb-6">{currentQuestion.hint}</p>}
            {currentQuestion.input_type === 'cvss-table' ? (
              <CVSSTableInput findings={parseFindings(currentAnswer)} onChange={findings => saveAnswer(JSON.stringify(findings))} />
            ) : (
              <textarea
                key={currentQuestion.id}
                aria-label={currentQuestion.question}
                value={currentAnswer}
                onChange={e => saveAnswer(e.target.value)}
                placeholder={currentQuestion.input_type === 'code' ? 'Paste your code here...' : currentQuestion.input_type === 'list' ? 'One item per line...' : 'Type your answer…'}
                rows={currentQuestion.input_type === 'code' ? 10 : 6}
                className={`w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-forge-purple/60 resize-none ${currentQuestion.input_type === 'code' ? 'font-mono text-xs' : ''}`}
                autoFocus
              />
            )}
            <div className="flex items-center gap-3 mt-4 flex-wrap">
              {currentQ > 0 && (
                <button onClick={() => goTo(currentQ - 1)} className="forge-btn-secondary">← Back</button>
              )}
              <span className="text-xs text-white/40">{currentQuestion.required ? 'Answers save as you type' : 'Optional · answers save as you type'}</span>
              <button onClick={() => goTo(currentQ + 1)} disabled={currentQuestion.required && !currentAnswer.trim()}
                className="forge-btn-primary ml-auto">
                {currentQ < questions.length - 1 ? 'Next →' : 'Generate document →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generating */}
      {stage === 'generating' && (
        <div className="flex-1 p-8 max-w-4xl mx-auto w-full">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-5 h-5 border-2 border-forge-purple/30 border-t-forge-purple rounded-full animate-spin"/>
            <p className="text-sm text-white/60">AI is writing your complete document…</p>
          </div>
          {streamed && <MarkdownRenderer content={streamed} theme={project.design_theme} className="p-8 rounded-xl"/>}
        </div>
      )}

      {/* Reviewing */}
      {stage === 'reviewing' && (
        <div className="flex-1 p-8 max-w-4xl mx-auto w-full">
          {rewriteMode && (
            <div className="forge-card p-5 mb-6 border-forge-purple/30">
              <h3 className="text-sm font-medium mb-3 text-white">✦ Rewrite instructions</h3>
              <textarea aria-label="Rewrite instructions" value={rewriteFeedback} onChange={e => setRewriteFeedback(e.target.value)}
                placeholder="e.g. Make the executive summary shorter, add more technical detail to the findings section…"
                rows={3} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-forge-purple/60 resize-none mb-3" autoFocus/>
              <div className="flex gap-2">
                <button onClick={() => setRewriteMode(false)} className="forge-btn-secondary text-xs">Cancel</button>
                <button onClick={() => runAI(buildRegeneratePrompt(doc, rewriteFeedback), 'reviewing')} disabled={!rewriteFeedback.trim()} className="forge-btn-primary text-xs">
                  Rewrite →
                </button>
              </div>
            </div>
          )}
          <MarkdownEditor value={doc} onChange={saveEdited} minHeight="600px" theme={project.design_theme}/>
        </div>
      )}
    </div>

    {stage === 'reviewing' && (
      <>
        <style>{`@media print { html, body { background: ${pageColor ?? '#fff'} !important; } }`}</style>
        <table className="print-doc" data-theme={project.design_theme}>
          <thead><tr><td /></tr></thead>
          <tbody><tr><td><MarkdownRenderer content={doc} theme={project.design_theme} /></td></tr></tbody>
          <tfoot><tr><td /></tr></tfoot>
        </table>
      </>
    )}
    </>
  )
}
