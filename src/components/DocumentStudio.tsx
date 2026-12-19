import { useEffect, useRef, useState } from 'react'
import { CanvasReference } from './CanvasReference'
import { BookOpen, Check, Download, FileUp, ImagePlus, Link2, List, Pencil, Plus, Printer } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { useProjectStore } from '../store/useProjectStore'
import { downloadText, fileName, fromMarkdown, toMarkdown } from '../lib/markdown'
import type { DocumentBlock } from '../types/workspace'

function InlineText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part)}</>
}
function Block({ block, selected, readOnly, onSelect, onPin }: { block: DocumentBlock; selected: boolean; readOnly: boolean; onSelect: () => void; onPin: () => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(block.text)
  const update = useWorkspaceStore(s => s.updateDocumentBlock)
  const finish = (save: boolean) => { if (save && draft !== block.text) update(block.id, draft); setEditing(false) }
  if (editing) return <textarea className="property-input block-editor" autoFocus value={draft} onChange={e => setDraft(e.target.value)}
    onBlur={() => finish(true)} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); finish(false) } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.blur() }} aria-label="Edit document block" />
  const start = () => { if (!readOnly && block.type !== 'canvas') { setDraft(block.text); setEditing(true) } }
  return <div id={'doc-' + block.id} className={'document-block block-' + block.type + (selected ? ' block-selected' : '')}
    tabIndex={0} onClick={onSelect} onDoubleClick={start} onKeyDown={e => { if (e.key === 'Enter') start() }}>
    {block.type === 'canvas' ? <CanvasReference itemId={block.canvasItemId} label={block.text} />
      : block.type === 'code' || block.type === 'table' ? <pre>{block.text}</pre>
      : block.type === 'checklist' ? block.text.split('\n').map((line, i) => <p className="checklist-line" key={i}><span className="checklist-box"><Check size={10} /></span>{line}</p>)
      : <InlineText text={block.text} />}
    {selected && !readOnly && block.type !== 'canvas' && <button className="doc-pin" title="Pin to canvas" aria-label="Pin to canvas" onMouseDown={e => e.preventDefault()} onClick={e => { e.stopPropagation(); onPin() }}><Link2 size={14} /> Pin</button>}
  </div>
}
export function DocumentStudio() {
  const state = useWorkspaceStore()
  const readOnly = useProjectStore(s => s.accessMode === 'view')
  const [source, setSource] = useState(false)
  const [draft, setDraft] = useState('')
  const [outline, setOutline] = useState(false)
  const [pdf, setPdf] = useState<{ url: string; name: string } | null>(null)
  const [page, setPage] = useState(1)
  const [pdfZoom, setPdfZoom] = useState(100)
  const [snippet, setSnippet] = useState('')
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)
  const blocks = state.documentBlocks
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url) }, [pdf])
  const pin = (block: DocumentBlock, text = block.text) => {
    const s = useWorkspaceStore.getState()
    const selection = window.getSelection()
    const anchor = selection?.anchorNode?.parentElement?.closest('#doc-' + CSS.escape(block.id))
    const selected = anchor ? selection?.toString().trim() : ''
    const content = selected || text
    const itemId = s.addCanvasItem('sticky', 500, 340)
    s.updateCanvasItem(itemId, { title: 'Document reference', description: content.slice(0, 2000), sourceBlockId: block.id }, false)
    s.setMode('split'); setNotice('Pinned to canvas.')
  }
  const add = () => { const id = state.addDocumentBlock(); setTimeout(() => document.getElementById('doc-' + id)?.focus(), 0) }
  const openFile = async (file: File) => {
    setNotice('')
    if (file.size > 3_000_000) { setNotice('Choose a file smaller than 3 MB.'); return }
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      setPdf({ url: URL.createObjectURL(file), name: file.name }); setPage(1); setPdfZoom(100); return
    }
    try {
      const text = await file.text()
      const imported = /\.md$/i.test(file.name) ? fromMarkdown(text)
        : [{ id: crypto.randomUUID(), type: /\.(txt|log)$/i.test(file.name) ? 'paragraph' as const : 'code' as const, text }]
      if (imported.some(b => b.text.length > 500000)) { setNotice('A document block exceeds the 500,000 character limit. Split the file into smaller sections.'); return }
      if (blocks.length && !window.confirm('Replace the current project notes with this file?')) return
      useWorkspaceStore.getState().replaceDocumentBlocks(imported); setPdf(null); setSource(false); setNotice('Document imported.')
    } catch { setNotice('Unable to read this file.') }
  }
  const openSource = () => { setDraft(toMarkdown(blocks, true)); setSource(true); setPdf(null) }
  const slash = (command: string) => {
    const templates: Record<string, string> = { h1: '# Heading', h2: '## Heading', checklist: '- [ ] Task', code: '```\ncode\n```', callout: '> Callout', table: '| Column | Column |\n| --- | --- |\n| Value | Value |' }
    const insert = templates[command] + '\n\n'
    const el = editorRef.current, start = el?.selectionStart ?? draft.length, end = el?.selectionEnd ?? start
    const before = draft.slice(0, start).replace(/\/(h1|h2|checklist|code|callout|table)?$/, '')
    setDraft(before + insert + draft.slice(end))
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(before.length + insert.length, before.length + insert.length) })
  }
  const snapshot = () => {
    const item = state.canvasItems.find(i => i.id === state.selectedId) ?? state.canvasItems[0]
    if (!item) { setNotice('Add a canvas object first.'); return }
    state.addDocumentBlock({ type: 'canvas', text: item.title || 'Canvas snapshot', canvasItemId: item.id }); setNotice('Canvas reference inserted.')
  }
  return <section className="document-pane" aria-label="Document Studio">
    <div className="pane-header doc-pane-header"><div className="pane-crumbs"><span className="doc-icon"><BookOpen size={12} /></span><b>Project notes</b></div>
      <div className="doc-actions">
        <button title="Outline" aria-label="Toggle outline" onClick={() => setOutline(!outline)}><List size={15} /></button>
        {!readOnly && <><button title="Open local document" aria-label="Open local document" onClick={() => fileRef.current?.click()}><FileUp size={15} /></button>
          <input ref={fileRef} hidden type="file" accept=".md,.txt,.pdf,.js,.jsx,.ts,.tsx,.py,.json,.css,.html,.java,.cpp,.c,.sql,.yaml,.yml,.go,.rs" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void openFile(f) }} />
          <button title="Edit Markdown" aria-label="Edit Markdown" onClick={source ? () => { setSource(false) } : openSource}><Pencil size={15} /></button>
          <button title="Insert canvas reference" aria-label="Insert canvas reference" onClick={snapshot}><ImagePlus size={15} /></button>
          <button title="Add block" aria-label="Add document block" onClick={add}><Plus size={16} /></button></>}
      </div>
    </div>
    {notice && <div className="doc-notice" role="status" onClick={() => setNotice('')}>{notice}</div>}
    {outline && <nav className="doc-outline" aria-label="Document outline">{blocks.filter(b => b.type === 'title' || b.type === 'heading').map(b =>
      <button key={b.id} onClick={() => { setSource(false); setPdf(null); setTimeout(() => document.getElementById('doc-' + b.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0) }}>{b.text}</button>)}
      {!blocks.some(b => b.type === 'title' || b.type === 'heading') && <span>No headings yet.</span>}</nav>}
    {pdf ? <div className="pdf-viewer"><div className="doc-actions pdf-controls">
      <button onClick={() => setPage(Math.max(1, page - 1))}>−</button><label>Page <input type="number" min="1" value={page} onChange={e => setPage(Math.max(1, Number(e.target.value) || 1))} /></label>
      <button onClick={() => setPage(page + 1)}>+</button><select aria-label="PDF zoom" value={pdfZoom} onChange={e => setPdfZoom(Number(e.target.value))}>{[50,75,100,125,150,200].map(z => <option key={z} value={z}>{z}%</option>)}</select>
      <button onClick={() => setPdf(null)}>Close PDF</button></div>
      <iframe title={pdf.name} src={pdf.url + '#page=' + page + '&zoom=' + pdfZoom} />
      {!readOnly && <div className="pdf-snippet"><input placeholder="Paste a snippet from this page" value={snippet} onChange={e => setSnippet(e.target.value)} />
        <button disabled={!snippet.trim()} onClick={() => { state.addDocumentBlock({ type: 'callout', text: pdf.name + ' · page ' + page + '\n' + snippet }); setSnippet(''); setNotice('Snippet added to notes. Close PDF to pin it.') }}>Add to notes</button></div>}</div>
    : source ? <div className="markdown-editor">
      <div className="slash-actions">{['h1','h2','checklist','code','callout','table'].map(c => <button key={c} onClick={() => slash(c)}>/{c}</button>)}</div>
      <textarea ref={editorRef} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { const prefix = draft.slice(0, e.currentTarget.selectionStart); const match = /\/(h1|h2|checklist|code|callout|table)$/.exec(prefix); if (match && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); slash(match[1]) } }} placeholder="Write Markdown..." aria-label="Markdown source" />
      <details open><summary>Live preview</summary><div className="markdown-preview">{fromMarkdown(draft).map(b => <div key={b.id} className={'document-block block-' + b.type}>{b.type === 'code' || b.type === 'table' ? <pre>{b.text}</pre> : <InlineText text={b.text} />}</div>)}</div></details>
      <div className="doc-actions"><button className="project-primary" onClick={() => {
        state.replaceDocumentBlocks(fromMarkdown(draft, blocks)); setSource(false); setNotice('Markdown saved.')
      }}>Apply</button><button onClick={() => setSource(false)}>Cancel</button></div>
    </div>
    : <><div className="document-scroll"><article className="document-page"><div className="doc-kicker"><span>PRODUCT STUDIO</span><span>·</span><span>NOTES</span></div>
      {blocks.map(b => <Block key={b.id} block={b} selected={state.selectedId === b.id} readOnly={readOnly} onSelect={() => state.select(b.id)} onPin={() => pin(b)} />)}
    </article></div><div className="doc-footer">
      {!readOnly && <button onClick={add}><Plus size={13} /> Block</button>}
      <button title="Export Markdown" onClick={() => downloadText(fileName(state.title) + '.md', toMarkdown(blocks), 'text/markdown')}><Download size={13} /> Markdown</button>
      <button title="Print document" onClick={() => window.print()}><Printer size={13} /> Print</button>
    </div></>}
  </section>
}
