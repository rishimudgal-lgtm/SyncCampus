import { useEffect, useState } from 'react'
import { Check, Copy, Download, Link2, Trash2, X } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { useProjectStore } from '../store/useProjectStore'
import { projectApi } from '../lib/projectApi'
import type { ShareLink } from '../lib/projectApi'
import { flush } from '../lib/projectSync'
import { exportPng, exportSvg } from '../lib/canvasExport'

const shortcutRows = [
  ['Select tool', 'V'], ['Pan canvas', 'H / Space + drag'], ['Comment', 'C'], ['Text', 'T'], ['Shape', 'R'], ['Connector', 'A / L'],
  ['Sticky note', 'S'], ['Frame', 'F'], ['Command palette', 'Ctrl / ⌘ K'], ['Undo', 'Ctrl Z'], ['Redo', 'Ctrl Shift Z'], ['Zoom in / out', '+ / −'], ['Fit canvas', 'Shift 1'],
]
const shareUrl = (id: string) => {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('share', id)
  return url.href
}
export function ModalHost() {
  const modal = useWorkspaceStore(s => s.modal)
  const setModal = useWorkspaceStore(s => s.setModal)
  const activeId = useProjectStore(s => s.activeId)
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [password, setPassword] = useState('')
  const [shares, setShares] = useState<ShareLink[]>([])
  const [link, setLink] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [grid, setGrid] = useState(false)
  useEffect(() => {
    if (!modal) { setPassword(''); setLink(''); setMessage(''); setShares([]); return }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setModal(null) }
    window.addEventListener('keydown', onKeyDown)
    if (modal === 'share' && activeId) void projectApi.listShares(activeId).then(setShares).catch(e => setMessage(e.message))
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modal, activeId, setModal])
  if (!modal || modal === 'palette') return null
  const copy = async (id: string) => {
    const url = shareUrl(id); setLink(url)
    try { await navigator.clipboard.writeText(url); setMessage('Link copied. Share the password separately.') }
    catch { setMessage('Select and copy the link below.') }
  }
  const create = async () => {
    if (!activeId) return
    setBusy(true); setMessage('')
    try {
      await flush()
      const share = await projectApi.createShare(activeId, mode, password)
      setShares(previous => [share, ...previous]); setPassword(''); await copy(share.id)
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to create link.') }
    finally { setBusy(false) }
  }
  const revoke = async (id: string) => {
    if (!activeId) return
    setBusy(true)
    try {
      await projectApi.revokeShare(activeId, id)
      setShares(previous => previous.filter(s => s.id !== id)); setLink(''); setMessage('Link revoked.')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to revoke link.') }
    finally { setBusy(false) }
  }
  const exportWorkspace = () => {
    const { title, canvasItems, documentBlocks, connections, comments } = useWorkspaceStore.getState()
    const file = new Blob([JSON.stringify({ version: 1, workspace: { title, canvasItems, documentBlocks, connections, comments } }, null, 2)], { type: 'application/json' })
    const href = URL.createObjectURL(file), anchor = document.createElement('a')
    anchor.href = href; anchor.download = (title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'workspace') + '.synccampus.json'
    anchor.click(); setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  return <div className="modal-scrim" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null) }}>
    <section className={'modal-card ' + (modal === 'shortcuts' ? 'shortcuts-modal' : '')} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-heading"><div><span className="eyebrow">{modal === 'share' ? 'PROJECT ACCESS' : 'KEYBOARD'}</span><h2 id="modal-title">{modal === 'share' ? 'Share project' : 'Keyboard shortcuts'}</h2></div>
        <button className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={17} /></button></div>
      {modal === 'share' ? <>
        <p className="modal-description">Create a password-protected link. Links expire after 30 days. Send the password separately.</p>
        <form className="project-form" onSubmit={e => { e.preventDefault(); void create() }}>
          <label>Access<select value={mode} onChange={e => setMode(e.target.value as 'view' | 'edit')}><option value="view">View only</option><option value="edit">Can edit</option></select></label>
          <label>Link password<input type="password" minLength={8} maxLength={128} required autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
          <button className="project-primary" disabled={busy || password.length < 8}><Link2 size={15} /> Create secure link</button>
        </form>
        {link && <textarea className="property-input share-link-field" readOnly value={link} aria-label="Project link" onFocus={e => e.currentTarget.select()} />}
        {message && <p role="status" className="modal-description">{message}</p>}
        {!!shares.length && <div className="share-list"><b>Existing links</b>{shares.map(s => <div className="share-list-row" key={s.id}>
          <span>{s.mode === 'view' ? 'View only' : 'Can edit'}<small>Expires {new Date(s.expiresAt).toLocaleDateString()}</small></span>
          <button className="icon-button" title="Copy link" onClick={() => void copy(s.id)}><Copy size={15} /></button>
          <button className="icon-button" title="Revoke link" disabled={busy} onClick={() => void revoke(s.id)}><Trash2 size={15} /></button></div>)}</div>}
        <div className="export-options"><label><input type="checkbox" checked={grid} onChange={e => setGrid(e.target.checked)} /> Include dot grid</label>
          <button className="export-link-button" onClick={() => { const s = useWorkspaceStore.getState(); exportSvg(s.title, s.canvasItems, s.connections, s.theme, grid) }}>SVG</button>
          <button className="export-link-button" onClick={() => { const s = useWorkspaceStore.getState(); void exportPng(s.title, s.canvasItems, s.connections, s.theme, grid).catch(e => setMessage(e.message)) }}>PNG</button></div>
        <button className="export-link-button" onClick={exportWorkspace}><Download size={15} /> Export workspace as JSON</button>
        {message.startsWith('Link copied') && <Check size={14} />}
      </> : <div className="shortcut-list">{shortcutRows.map(([label, shortcut]) => <div className="shortcut-row" key={label}><span>{label}</span><kbd>{shortcut}</kbd></div>)}<div className="shortcut-footnote">On Mac, use ⌘ in place of Ctrl.</div></div>}
    </section>
  </div>
}

