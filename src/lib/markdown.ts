import type { DocumentBlock } from '../types/workspace'

export function toMarkdown(blocks: DocumentBlock[], preserveReferences = false) {
  return blocks.map(block => {
    switch (block.type) {
      case 'title': return '# ' + block.text
      case 'heading': return '## ' + block.text
      case 'callout': return block.text.split('\n').map(line => '> ' + line).join('\n')
      case 'checklist': return block.text.split('\n').map(line => '- [ ] ' + line).join('\n')
      case 'code': return '```\n' + block.text + '\n```'
      case 'table': return block.text
      case 'canvas': return preserveReferences ? '<!-- synccampus-canvas:' + encodeURIComponent(block.id) + ' -->' : '[Canvas snapshot: ' + block.text + ']'
      default: return block.text
    }
  }).join('\n\n')
}
export function fromMarkdown(source: string, previous: DocumentBlock[] = []): DocumentBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const result: DocumentBlock[] = []
  const push = (type: DocumentBlock['type'], text: string) => {
    const old = previous[result.length]
    result.push({ id: old?.type === type ? old.id : crypto.randomUUID(), type, text })
  }
  for (let i = 0; i < lines.length;) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    const ref = /^<!-- synccampus-canvas:([^ ]+) -->$/.exec(line)
    if (ref) {
      let id = ''; try { id = decodeURIComponent(ref[1]) } catch { /* Ignore malformed references. */ }
      const block = previous.find(b => b.id === id && b.type === 'canvas')
      if (block) result.push({ ...block }); else push('paragraph', '[Canvas reference unavailable]')
      i++; continue
    }
    if (line.startsWith('```')) {
      const content: string[] = []; i++
      while (i < lines.length && !lines[i].startsWith('```')) content.push(lines[i++])
      if (i < lines.length) i++
      push('code', content.join('\n')); continue
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line)
    if (heading) { push(heading[1].length === 1 ? 'title' : 'heading', heading[2]); i++; continue }
    if (/^>\s?/.test(line)) {
      const content: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i])) content.push(lines[i++].replace(/^>\s?/, ''))
      push('callout', content.join('\n')); continue
    }
    if (/^[-*]\s+\[[ xX]\]\s*/.test(line)) {
      const content: string[] = []
      while (i < lines.length && /^[-*]\s+\[[ xX]\]\s*/.test(lines[i])) content.push(lines[i++].replace(/^[-*]\s+\[[ xX]\]\s*/, ''))
      push('checklist', content.join('\n')); continue
    }
    const content = [line]; i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|\x60\x60\x60|[-*]\s+\[[ xX]\])/.test(lines[i])) content.push(lines[i++])
    const text = content.join('\n')
    push(content.length > 1 && /^\s*\|?.+\|.+\n\s*\|?\s*:?-{3,}/.test(text) ? 'table' : 'paragraph', text)
  }
  return result
}
export function downloadText(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const fileName = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace'
