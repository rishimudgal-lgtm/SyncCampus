import React from 'react'
import { createRoot } from 'react-dom/client'
import { WorkspaceStage } from '../src/components/WorkspaceStage'
import { CommandPalette } from '../src/components/CommandPalette'
import { InspectorPanel } from '../src/components/InspectorPanel'
import { useWorkspaceStore } from '../src/store/useWorkspaceStore'
import { useProjectStore } from '../src/store/useProjectStore'
import '../src/index.css'

const studio = new URLSearchParams(location.search).has('studio')
const view = new URLSearchParams(location.search).has('view')
useProjectStore.setState({ accessMode: view ? 'view' : 'owner', activeId: studio ? 'harness' : null })
useWorkspaceStore.setState({ theme: 'light', mode: studio ? 'split' : 'canvas', zoom: 85, selectedId: 'brief' })
createRoot(document.getElementById('root')!).render(
  <div className="studio-shell theme-light" data-theme="light"><div className="studio-content"><WorkspaceStage /><InspectorPanel />{studio && <button data-test-palette onClick={() => useWorkspaceStore.getState().setModal('palette')}>Commands</button>}<CommandPalette /></div></div>
)

