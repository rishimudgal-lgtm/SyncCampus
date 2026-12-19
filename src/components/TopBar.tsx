import { useState } from 'react'
import { ChevronDown, Columns2, FileText, FolderOpen, LayoutGrid, Moon, Plus, Search, Redo2, Share2, Sun, Undo2 } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { useProjectStore } from '../store/useProjectStore'
import { authApi } from '../lib/http'
import { flush } from '../lib/projectSync'
import { SyncCampusLogo } from './SyncCampusLogo'
import type { WorkspaceMode } from '../types/workspace'

const modes: { id: WorkspaceMode; label: string; shortLabel: string; icon: typeof LayoutGrid }[] = [
  { id: 'canvas', label: 'Canvas Mode', shortLabel: 'Canvas', icon: LayoutGrid },
  { id: 'split', label: 'Split View: Canvas + Doc', shortLabel: 'Split', icon: Columns2 },
  { id: 'document', label: 'Document Studio', shortLabel: 'Document', icon: FileText },
]
export function TopBar({ accountName }: { accountName: string }) {
  const { title, setTitle, mode, setMode, theme, toggleTheme, setModal, undo, redo, past, future } = useWorkspaceStore()
  const { activeId, phase, connected, setDashboard, accessMode } = useProjectStore()
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState('')
  const commit = () => { if (draft.trim() && draft.trim() !== title) setTitle(draft.trim()); setRenaming(false) }
  const exit = async () => {
    try {
      await flush()
      if (accessMode === 'owner') {
        await authApi.signOut()
      } else {
        const id = new URL(location.href).searchParams.get('share')
        try { if (id) sessionStorage.removeItem('synccampus.share.' + id) } catch { /* Storage disabled. */ }
      }
      location.replace(location.pathname)
    } catch (error) { useProjectStore.setState({ error: error instanceof Error ? error.message : 'Unable to sign out.' }) }
  }
  const status = phase === 'loading' ? 'Loading…' : phase === 'saving' ? 'Saving…' : phase === 'error' ? 'Save error' : activeId ? 'Saved' : 'No project'
  return <>
    <div className="window-bar"><div className="window-controls" aria-hidden="true"><span /><span /><span /></div>
      <div className="window-title">SyncCampus <span>·</span> Studio</div>
      <div className="window-status" role="status">{accountName && <span className="account-name" title={accountName}>{accountName} ·</span>}<span className={'status-dot ' + (phase === 'error' ? 'status-error' : '')} /> {status}{activeId && !connected ? ' · Reconnecting' : ''}</div></div>
    <header className="topbar">
      <div className="brand-group"><SyncCampusLogo size={35} /><div className="brand-copy"><span className="brand-wordmark">sync<span>campus</span></span>
        <div className="workspace-name">{renaming ? <input autoFocus maxLength={200} value={draft} onChange={event => setDraft(event.target.value)}
          onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') setRenaming(false) }} aria-label="Project title" />
          : <button disabled={!activeId || accessMode === 'view'} onClick={() => { setDraft(title); setRenaming(true) }} title="Rename project">{activeId ? title : 'Projects'}<ChevronDown size={12} /></button>}</div></div></div>
      <div className="mode-switch" role="tablist" aria-label="Workspace mode">{modes.map(({ id, label, shortLabel, icon: Icon }) =>
        <button key={id} disabled={!activeId} role="tab" aria-selected={mode === id} className={'mode-tab ' + (mode === id ? 'active' : '')} onClick={() => setMode(id)} title={label}><Icon size={15} /><span>{shortLabel}</span></button>)}</div>
      <div className="header-actions">
        <button className="icon-button" title="Command palette (Ctrl/⌘ K)" aria-label="Command palette" disabled={!activeId} onClick={() => setModal('palette')}><Search size={17} /></button>
        {accessMode === 'owner' && <><button className="project-action header-projects" onClick={() => setDashboard(true)}><FolderOpen size={15} /> Projects</button>
        <button className="share-button new-project-button" onClick={() => setDashboard(true, true)}><Plus size={16} /> New Project</button></>}
        <span className="header-divider" />
        <div className="history-actions"><button className="icon-button" disabled={accessMode === 'view' || !activeId || !past.length} aria-label="Undo" onClick={undo} title="Undo"><Undo2 size={17} /></button>
          <button className="icon-button" disabled={accessMode === 'view' || !activeId || !future.length} aria-label="Redo" onClick={redo} title="Redo"><Redo2 size={17} /></button></div>
        <button className="icon-button theme-button" aria-label={'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' theme'} onClick={toggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
        {accessMode === 'owner' && <button className="share-button" disabled={!activeId} onClick={() => setModal('share')}><Share2 size={15} /> Share</button>}
        <button className="project-action account-button" title={accountName || 'Shared access'} onClick={() => void exit()}>{accessMode === 'owner' ? 'Sign out' : 'Leave share'}</button>
      </div>
    </header>
  </>
}
