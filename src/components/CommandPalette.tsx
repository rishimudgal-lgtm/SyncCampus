import { useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { useProjectStore } from '../store/useProjectStore'
import { exportSvg } from '../lib/canvasExport'
import type { ToolId } from '../types/workspace'

export function CommandPalette() {
  const modal = useWorkspaceStore(s => s.modal)
  const state = useWorkspaceStore()
  const access = useProjectStore(s => s.accessMode)
  const active = useProjectStore(s => s.activeId)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (modal === 'palette') { setQuery(''); setIndex(0); input.current?.focus() } }, [modal])
  const actions = useMemo(() => {
    const close = () => useWorkspaceStore.getState().setModal(null)
    const list: { label: string; group: string; run: () => void }[] = [
      { label: 'Toggle light / dark theme', group: 'Workspace', run: () => state.toggleTheme() },
      { label: 'Canvas mode', group: 'Workspace', run: () => state.setMode('canvas') },
      { label: 'Split view', group: 'Workspace', run: () => state.setMode('split') },
      { label: 'Document Studio', group: 'Workspace', run: () => state.setMode('document') },
      { label: 'Fit canvas to screen', group: 'Canvas', run: () => { state.setMode('canvas'); setTimeout(() => state.fitToScreen(), 50) } },
      { label: 'Export canvas as SVG', group: 'Export', run: () => exportSvg(state.title, state.canvasItems, state.connections, state.theme) },
    ]
    if (access !== 'view') {
      const tools: [ToolId, string][] = [['select','Select'],['hand','Hand'],['shape','Shape'],['sticky','Sticky note'],['text','Text'],['connector','Connector'],['comment','Comment'],['frame','Frame']]
      for (const [tool, label] of tools) list.push({ label: label + ' tool', group: 'Tools', run: () => { state.setMode('canvas'); state.setActiveTool(tool) } })
    }
    if (state.canvasItems.some(i => i.kind === 'frame')) list.push({ label: 'Start presentation', group: 'Frames', run: () => state.startPresentation() })
    for (const item of state.canvasItems) list.push({ label: item.title || 'Untitled object', group: item.kind === 'frame' ? 'Frame' : 'Canvas', run: () => {
      state.setMode('canvas'); state.select(item.id)
      setTimeout(() => { const s = useWorkspaceStore.getState(), scale = s.zoom / 100; s.setView(s.zoom, {
        x: -s.viewport.width * .04 - (item.x + item.width / 2 - 500) * scale,
        y: -s.viewport.height * .01 - (item.y + item.height / 2 - 340) * scale,
      }) }, 30)
    } })
    for (const block of state.documentBlocks) list.push({ label: block.text.slice(0, 100) || 'Empty block', group: 'Document', run: () => {
      state.setMode('document'); state.select(block.id)
      setTimeout(() => document.getElementById('doc-' + block.id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50)
    } })
    const needle = query.trim().toLowerCase()
    return list.filter(a => (a.group + ' ' + a.label).toLowerCase().includes(needle)).slice(0, 80).map(a => ({ ...a, run: () => { close(); a.run() } }))
  }, [state, access, query])
  if (modal !== 'palette' || !active) return null
  const run = (i: number) => actions[i]?.run()
  return <div className="modal-scrim palette-scrim" onMouseDown={e => { if (e.target === e.currentTarget) state.setModal(null) }}>
    <section className="palette-dialog" role="dialog" aria-modal="true" aria-label="Command palette">
      <input ref={input} value={query} placeholder="Search actions, canvas and notes…" aria-label="Search commands"
        onChange={e => { setQuery(e.target.value); setIndex(0) }} onKeyDown={e => {
          if (e.key === 'Escape') state.setModal(null)
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(0, Math.min(actions.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))) }
          if (e.key === 'Enter') { e.preventDefault(); run(index) }
        }} />
      <div className="palette-results">{actions.length ? actions.map((a, i) => <button key={a.group + i} className={index === i ? 'palette-active' : ''} onMouseEnter={() => setIndex(i)} onClick={a.run}>
        <span>{a.label}</span><small>{a.group}</small></button>) : <p>No matching actions.</p>}</div>
      <footer>↑ ↓ Navigate · Enter to open · Esc to close</footer>
    </section>
  </div>
}
