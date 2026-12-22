// Run with `npm test` (Node 22.18+, which can import these dependency-free .ts files directly).
import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateCVSS, vectorToMetrics, QUICK_PRESETS } from '../src/lib/cvss/calculator.ts'
import { readSSE, ADAPTERS } from '../src/lib/llm/providers.ts'
import { buildDocumentPrompt } from '../src/lib/prompts/index.ts'

test('CVSS scores match the FIRST.org calculator', () => {
  const cases = {
    'AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H': 9.8,
    'AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H': 10.0,
    'AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N': 8.1, // rounds up
    'AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N': 6.1, // reflected XSS
    'AV:N/AC:L/PR:L/UI:N/S:U/C:L/I:L/A:N': 5.4,
    'AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N': 0,
  }
  for (const [vector, score] of Object.entries(cases)) {
    assert.equal(calculateCVSS(vectorToMetrics(vector)).score, score, vector)
  }
  for (const p of QUICK_PRESETS) assert.equal(calculateCVSS(p.metrics).severity, p.name)
})

test('no text is lost however the network splits the stream', async () => {
  const doc = 'Café — report ✦ with a | table'
  const bytes = new TextEncoder().encode([...doc].map(t => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join('') + 'data: [DONE]')
  for (const size of [1, 7, 70, bytes.length]) {
    const body = new ReadableStream({
      start(c) { for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size)); c.close() },
    })
    let text = ''
    for await (const p of readSSE(body)) if (p && p !== '[DONE]') text += ADAPTERS.openai.parse(JSON.parse(p)).text
    assert.equal(text, doc, `chunk size ${size}`)
  }
})

test('CVSS findings reach the prompt exactly', () => {
  const template = { name: 'T', output_structure: [], question_schema: [{ id: 'q', section: 'CVSS', question: 'Q', input_type: 'cvss-table' }] }
  const vector = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H'
  const q = JSON.stringify([{ name: 'SQLi', severity: 'Critical', cvssScore: 9.8, cvssVector: vector, impact: 'Data loss', remediation: '' }])
  assert.ok(buildDocumentPrompt(template, { q }).includes(`- SQLi\n  CVSS: 9.8 (Critical) ${vector}\n  Impact: Data loss`))
})
