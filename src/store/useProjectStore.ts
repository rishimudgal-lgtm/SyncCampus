import { create } from 'zustand'
import type { AccessMode } from '../lib/projectApi'
import type { ProjectSummary } from '../types/project'
import type { WorkspaceSnapshot } from '../types/workspace'

export type SavePhase = 'loading' | 'idle' | 'saved' | 'saving' | 'error'
type ProjectState = {
  accessMode: AccessMode
  projects: ProjectSummary[]
  activeId: string | null
  phase: SavePhase
  connected: boolean
  error: string
  dashboardOpen: boolean
  createOpen: boolean
  busy: boolean
  recovery: WorkspaceSnapshot | null
  setDashboard: (open: boolean, create?: boolean) => void
}
export const useProjectStore = create<ProjectState>((set) => ({
  accessMode: 'owner', projects: [], activeId: null, phase: 'loading', connected: false, error: '',
  dashboardOpen: false, createOpen: false, busy: false, recovery: null,
  setDashboard: (dashboardOpen, create = false) => set({ dashboardOpen, createOpen: create }),
}))

