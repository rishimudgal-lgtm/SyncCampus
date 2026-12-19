import { useEffect } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { copySelection, pasteSelection } from './lib/canvasClipboard'
import { TopBar } from './components/TopBar'
import { WorkspaceStage } from './components/WorkspaceStage'
import { InspectorPanel } from './components/InspectorPanel'
import { BottomHud } from './components/BottomHud'
import { ModalHost } from './components/ModalHost'
import { ProjectsDashboard } from './components/ProjectsDashboard'
import { useWorkspaceStore } from './store/useWorkspaceStore'
import { useProjectStore } from './store/useProjectStore'
import { flush, retryInitialization, startProjectSync } from './lib/projectSync'
import type { ProjectAccess } from './lib/projectSync'
import type { ToolId } from './types/workspace'

const toolShortcuts: Record<string, ToolId> = { v: 'select', h: 'hand', c: 'comment', t: 'text', r: 'shape', l: 'connector', a: 'connector', s: 'sticky', f: 'frame' }
function KeyboardController() {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const projects = useProjectStore.getState()
      const state = useWorkspaceStore.getState()
      const target = event.target
      const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable)
      if (state.presentationIndex !== null) {
        if (event.key === 'Escape') state.stopPresentation()
        else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); state.stepPresentation(event.key === 'ArrowRight' ? 1 : -1) }
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && projects.activeId && !projects.dashboardOpen) { event.preventDefault(); state.setModal(state.modal === 'palette' ? null : 'palette'); return }
      if (event.key === 'Escape' && projects.dashboardOpen && projects.activeId && !projects.busy) { projects.setDashboard(false); return }
      if (typing || !projects.activeId || projects.dashboardOpen || projects.busy || state.modal) return
      const key = event.key.toLowerCase()
      if (projects.accessMode === 'view') {
        if (key === '?') state.setModal('shortcuts')
        else if (key === '+' || key === '=') state.zoomBy(10)
        else if (key === '-') state.zoomBy(-10)
        else if (event.code === 'Digit1' && event.shiftKey) state.fitToScreen()
        return
      }
      if ((event.ctrlKey || event.metaKey) && key === 'c' && window.getSelection()?.toString()) return
      if ((event.ctrlKey || event.metaKey) && ['c', 'v', 'd'].includes(key)) {
        const handled = key === 'c' ? copySelection() : key === 'v' ? pasteSelection() : copySelection() && pasteSelection()
        if (handled) event.preventDefault()
        return
      }
      if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
        event.preventDefault()
        if (key === 'y' || event.shiftKey) state.redo(); else state.undo()
        return
      }
      if (key === 'escape') { state.setActiveTool('select'); return }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (key === '?') state.setModal('shortcuts')
      else if (event.code === 'Digit1' && event.shiftKey) state.fitToScreen()
      else if (toolShortcuts[key]) state.setActiveTool(toolShortcuts[key])
      else if (key === '+' || key === '=') state.zoomBy(10)
      else if (key === '-') state.zoomBy(-10)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
  return null
}
export default function App({ access, accountName = '' }: { access: ProjectAccess; accountName?: string }) {
  const theme = useWorkspaceStore(s => s.theme)
  const inspectorOpen = useWorkspaceStore(s => s.inspectorOpen)
  const presentationIndex = useWorkspaceStore(s => s.presentationIndex)
  const items = useWorkspaceStore(s => s.canvasItems)
  const frames = items.filter(i => i.kind === 'frame')
  const { activeId, phase, error, dashboardOpen, busy, accessMode, recovery } = useProjectStore()
  useEffect(() => { startProjectSync(access) }, [access])
  useEffect(() => {
    if (busy && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }, [busy])
  return <div className={'studio-shell theme-' + theme} data-theme={theme}>
    <KeyboardController />{presentationIndex === null && <TopBar accountName={accountName} />}
    {error && !dashboardOpen && <div role="alert" className="project-error save-error">{error} <button onClick={() => { if (activeId) void flush().catch(() => {}); else if (accessMode === 'owner') retryInitialization(); else location.reload() }}>Retry</button></div>}
    {activeId ? <div className={'studio-content ' + (inspectorOpen ? '' : 'inspector-collapsed')}><WorkspaceStage />{presentationIndex === null && <><InspectorPanel /><BottomHud /></>}</div>
      : <main className="project-welcome"><h1>{phase === 'loading' ? 'Connecting to SyncCampus…' : 'Your project studio'}</h1><p>Open a saved project or create a new one.</p>
        {phase !== 'loading' && (accessMode === 'owner' ? <button className="project-primary" onClick={() => useProjectStore.getState().setDashboard(true, true)}>Open projects</button>
          : <button className="project-primary" onClick={() => location.reload()}>Reopen share</button>)}
        {recovery && accessMode !== 'owner' && <button className="project-action" onClick={() => {
          const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, workspace: recovery }, null, 2)], { type: 'application/json' }))
          const a = document.createElement('a'); a.href = url; a.download = 'synccampus-recovered.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
        }}>Download unsaved edits</button>}</main>}
    {presentationIndex !== null && <div className="presentation-controls"><button onClick={() => useWorkspaceStore.getState().stepPresentation(-1)}>←</button><span>{presentationIndex + 1} / {frames.length} · {frames[presentationIndex]?.title}</span><button onClick={() => useWorkspaceStore.getState().stepPresentation(1)}>→</button><button onClick={() => useWorkspaceStore.getState().stopPresentation()}>Exit</button></div>}
    <CommandPalette /><ModalHost />{access.mode === 'owner' && <ProjectsDashboard />}
  </div>
}

