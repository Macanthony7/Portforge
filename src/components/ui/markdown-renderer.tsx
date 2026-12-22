import { Fragment } from 'react'
import { cn } from '@/lib/utils'

interface MarkdownRendererProps {
  content: string
  /** A DESIGN_THEMES id. The colours live in globals.css. */
  theme?: string
  className?: string
}

const INLINE = /(`[^`]+`|\*\*.+?\*\*|\*[^*\s](?:[^*]*[^*\s])?\*|\[[^\]]*\]\([^)\s]+\))/g
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/

function renderInline(text: string): React.ReactNode {
  return text.split(INLINE).map((part, i) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{renderInline(part.slice(2, -2))}</strong>
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>
    const link = part.match(/^\[([^\]]*)\]\(([^)\s]+)\)$/)
    // The document is AI output and API keys live in this browser, so only ordinary web links become clickable.
    if (link && /^(https?:|mailto:)/i.test(link[2])) {
      return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>
    }
    return part
  })
}

function splitRow(row: string): string[] {
  return row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'))
}

/** Renders the list starting at lines[start]; deeper indentation becomes a nested list. */
function renderList(lines: string[], start: number, key: number): [React.ReactNode, number] {
  const [, indent, marker] = lines[start].match(LIST_ITEM)!
  const ordered = /\d/.test(marker)
  const items: React.ReactNode[][] = []
  let i = start
  while (i < lines.length) {
    const item = lines[i].match(LIST_ITEM)
    if (!item || item[1].length < indent.length) break
    if (item[1].length > indent.length) {
      const [nested, next] = renderList(lines, i, i)
      items[items.length - 1].push(nested)
      i = next
      continue
    }
    if (/\d/.test(item[2]) !== ordered) break
    items.push([renderInline(item[3])])
    i++
  }
  const children = items.map((item, n) => <li key={n}>{item.map((node, m) => <Fragment key={m}>{node}</Fragment>)}</li>)
  return [ordered ? <ol key={key} start={parseInt(marker)}>{children}</ol> : <ul key={key}>{children}</ul>, i]
}

export function MarkdownRenderer({ content, theme, className }: MarkdownRendererProps) {
  const lines = content.split(/\r?\n/)
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const key = i

    if (/^\s*```/.test(line)) {
      const code: string[] = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++])
      i++
      elements.push(<pre key={key}><code>{code.join('\n')}</code></pre>)
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const Tag = `h${Math.min(heading[1].length, 4)}` as 'h1' | 'h2' | 'h3' | 'h4'
      elements.push(<Tag key={key}>{renderInline(heading[2])}</Tag>)
      i++
      continue
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { elements.push(<hr key={key} />); i++; continue }

    if (line.startsWith('>')) {
      const quote: string[] = []
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''))
      elements.push(<blockquote key={key}>{renderInline(quote.join(' '))}</blockquote>)
      continue
    }

    if (LIST_ITEM.test(line)) {
      const [list, next] = renderList(lines, i, key)
      elements.push(list)
      i = next
      continue
    }

    if (line.includes('|') && /^[\s|:-]*-[\s|:-]*$/.test(lines[i + 1] ?? '')) {
      const headers = splitRow(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|')) rows.push(splitRow(lines[i++]))
      elements.push(
        <table key={key}>
          <thead><tr>{headers.map((h, n) => <th key={n}>{renderInline(h)}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{headers.map((_, c) => <td key={c}>{renderInline(row[c] ?? '')}</td>)}</tr>)}</tbody>
        </table>
      )
      continue
    }

    if (line.trim()) elements.push(<p key={key}>{renderInline(line)}</p>)
    i++
  }

  return <div data-theme={theme} className={cn('portforge-md', className)}>{elements}</div>
}
