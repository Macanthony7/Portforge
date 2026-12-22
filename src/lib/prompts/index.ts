import type { Template, CareerTrack, CVSSFinding } from '@/types'

const TRACK_CONTEXT: Record<CareerTrack, string> = {
  cybersecurity: 'cybersecurity professional, penetration tester, or security researcher',
}

/** Reads a stored cvss-table answer. */
export function parseFindings(answer: string | undefined): CVSSFinding[] {
  try {
    const parsed = JSON.parse(answer || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function findingsToText(findings: CVSSFinding[]): string {
  return findings
    .filter(f => f.name.trim() || f.cvssVector)
    .map(f => [
      `- ${f.name.trim() || 'Unnamed finding'}`,
      f.cvssVector && `  CVSS: ${f.cvssScore.toFixed(1)} (${f.severity}) ${f.cvssVector}`,
      f.impact.trim() && `  Impact: ${f.impact.trim()}`,
      f.remediation.trim() && `  Remediation: ${f.remediation.trim()}`,
    ].filter(Boolean).join('\n'))
    .join('\n')
}

export function buildDocumentPrompt(
  template: Template,
  answers: Record<string, string>
): string {
  const answersText = template.question_schema
    .map(q => {
      const answer = q.input_type === 'cvss-table'
        ? findingsToText(parseFindings(answers[q.id]))
        : answers[q.id]?.trim()
      if (!answer) return null
      return `### ${q.section} — ${q.question}\n${answer}`
    })
    .filter(Boolean)
    .join('\n\n')

  return `You are an expert technical writer creating professional documentation for a ${TRACK_CONTEXT.cybersecurity}.

Using the information provided below, write a COMPLETE, polished, professional document following the "${template.name}" format.

CRITICAL INSTRUCTIONS:
- Write the COMPLETE document — not a template, not placeholders, not instructions
- Use professional tone appropriate for a ${TRACK_CONTEXT.cybersecurity}'s portfolio or client deliverable
- Structure the document with clear markdown headings (##, ###)
- Where code was provided, include it in proper code blocks with language tags
- Never invent findings, evidence, hosts, dates or scores. Where information is missing, say so briefly
- The document must be immediately shareable with a recruiter or client
- Use markdown: headings, code blocks, bold, tables, bullet lists
- When CVSS scores and vector strings are present, copy them exactly into the findings table

OUTPUT SECTIONS TO INCLUDE:
${template.output_structure.map((s, i) => `${i + 1}. ${s.title}`).join('\n')}

USER PROVIDED INFORMATION:
${answersText}

Now write the complete, professional document in markdown format:`
}

export function buildRegeneratePrompt(
  currentContent: string,
  userFeedback: string
): string {
  return `You are rewriting a professional technical document for a ${TRACK_CONTEXT.cybersecurity}.

CURRENT DOCUMENT:
${currentContent}

USER INSTRUCTIONS:
${userFeedback}

Rewrite the ENTIRE document based on the feedback above. Keep the same professional standard. Return only the rewritten document content in markdown, no preamble or explanation.`
}
