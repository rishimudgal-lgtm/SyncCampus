import { ApiError, configureAccess, projectApi } from './projectApi'
import type { AccessMode } from './projectApi'
import { equal, mergeWorkspace } from './mergeWorkspace'
import { clearClipboard } from './canvasClipboard'
import { useProjectStore } from '../store/useProjectStore'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { workspaceOf } from '../types/project'
import type { Project, ProjectTemplate } from '../types/project'
import type { WorkspaceSnapshot } from '../types/workspace'

export type ProjectAccess = { mode: AccessMode; token?: string }
let access: ProjectAccess = { mode: 'owner' }
let base: Project | null = null
let applying = false
let started = false
let generation = 0
const ensureGeneration = (value: number) => { if (value !== generation) throw new Error('Session changed.') }
let saving: Promise<void> | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let poll: ReturnType<typeof setInterval> | undefined
let queued: Project | null = null
let polling = false
let stopListeners: (() => void) | null = null
const projects = useProjectStore
const workspace = () => workspaceOf(useWorkspaceStore.getState())
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.'
const dirty = () => !!base && !equal(workspace(), workspaceOf(base))
function upsert(project: Project) {
  if (access.mode !== 'owner') return
  const { id, title, revision, createdAt, updatedAt } = project
  projects.setState(s => ({ projects: [{ id, title, revision, createdAt, updatedAt }, ...s.projects.filter(x => x.id !== id)] }))
}
function apply(next: WorkspaceSnapshot, switching = false) {
  applying = true
  try {
    if (switching) useWorkspaceStore.getState().loadWorkspace(next)
    else if (!equal(workspace(), next)) {
      const state = useWorkspaceStore.getState()
      const exists = [...next.canvasItems, ...next.documentBlocks, ...next.connections].some(x => x.id === state.selectedId)
      useWorkspaceStore.setState({ ...next, comments: next.comments ?? [], selectedId: exists ? state.selectedId : '', past: [], future: [] })
    }
  } finally { applying = false }
}
function schedule(delay = 500) { clearTimeout(timer); timer = setTimeout(() => { void flush().catch(() => {}) }, delay) }
function disconnect() {
  clearInterval(poll)
  projects.setState({ connected: false })
}
function receive(remote: Project) {
  if (!base || remote.id !== base.id || remote.revision <= base.revision) return
  if (saving) { if (!queued || remote.revision > queued.revision) queued = remote; return }
  const merged = mergeWorkspace(workspaceOf(base), workspace(), workspaceOf(remote))
  base = remote
  apply(merged)
  upsert(remote)
  if (dirty()) { projects.setState({ phase: 'saving' }); schedule() }
  else projects.setState({ phase: 'saved', error: '' })
}
async function refreshCurrent(id: string) {
  if (polling || base?.id !== id) return
  polling = true
  try {
    const remote = await projectApi.get(id)
    if (base?.id !== id) return
    projects.setState({ connected: true })
    receive(remote)
  } catch (error) {
    if (base?.id !== id) return
    projects.setState({ connected: false })
    if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
      disconnect()
      const recovery = dirty() ? workspace() : null
      base = null
      projects.setState({ activeId: null, phase: 'error', recovery, dashboardOpen: access.mode === 'owner',
        error: access.mode === 'owner' ? 'This project is no longer available.' : 'This share has expired or was revoked. Reload to enter a new link.' })
    }
  } finally { polling = false }
}
function connect(id: string) {
  disconnect()
  poll = setInterval(() => { void refreshCurrent(id) }, 2500)
  void refreshCurrent(id)
}
async function saveLoop() {
  while (base && dirty()) {
    const current = base, draft = workspace()
    projects.setState({ phase: 'saving', error: '' })
    try {
      const saved = await projectApi.save(current.id, current.revision, draft)
      if (base?.id !== current.id) return
      base = saved
      upsert(saved)
    } catch (error) {
      if (base?.id !== current.id) return
      if (error instanceof ApiError && error.status === 409 && error.project && base?.id === current.id) {
        const remote = error.project
        const merged = mergeWorkspace(workspaceOf(current), workspace(), workspaceOf(remote))
        base = remote
        apply(merged)
        upsert(remote)
        continue
      }
      projects.setState({ phase: 'error', error: 'Changes are not saved. ' + message(error) })
      if (!(error instanceof ApiError && [401, 403, 404].includes(error.status))) schedule(3000)
      throw error
    }
  }
  if (base) projects.setState({ phase: 'saved', error: '' })
}
export async function flush() {
  clearTimeout(timer)
  if (saving) { await saving; if (dirty()) await flush(); return }
  if (!dirty()) { if (base) projects.setState({ phase: 'saved', error: '' }); return }
  const task = saveLoop()
  saving = task
  try { await task } finally {
    if (saving === task) {
      saving = null
      const remote = queued
      queued = null
      if (remote) receive(remote)
    }
  }
}
async function activate(project: Project) {
  disconnect()
  queued = null
  base = project
  apply(workspaceOf(project), true)
  upsert(project)
  projects.setState({ activeId: project.id, phase: 'saved', error: '', dashboardOpen: false, recovery: null })
  if (access.mode === 'owner') {
    const url = new URL(location.href)
    url.searchParams.set('project', project.id)
    history.replaceState(null, '', url)
    try { localStorage.setItem('synccampus.project', project.id) } catch { /* Storage may be disabled. */ }
  }
  connect(project.id)
}
function requireOwner() { if (access.mode !== 'owner') throw new Error('Only the project owner can manage projects.') }
export async function openProject(id: string) {
  const epoch = generation
  requireOwner()
  if (base?.id === id) { projects.setState({ dashboardOpen: false }); return }
  await flush()
  const project = await projectApi.get(id)
  ensureGeneration(epoch)
  await flush()
  ensureGeneration(epoch)
  await activate(project)
}
export async function createProject(title: string, template: ProjectTemplate = 'blank', content?: WorkspaceSnapshot) {
  const epoch = generation
  requireOwner()
  await flush()
  ensureGeneration(epoch)
  const created = await projectApi.create(title.trim(), template, content)
  ensureGeneration(epoch)
  upsert(created)
  await flush()
  ensureGeneration(epoch)
  await activate(created)
}
export async function importProjects(input: unknown) {
  const epoch = generation
  requireOwner()
  if (!input || typeof input !== 'object') throw new Error('Invalid project backup.')
  const data = input as { version?: number; projects?: unknown[]; workspace?: unknown }
  const entries = data.projects ?? (data.workspace ? [data.workspace] : [])
  if (data.version !== 1 || !Array.isArray(entries) || !entries.length || entries.length > 100) throw new Error('Choose a SyncCampus backup with 1–100 projects.')
  const workspaces = entries as WorkspaceSnapshot[]
  if (workspaces.some(w => !w || typeof w.title !== 'string' || !w.title.trim() || !Array.isArray(w.canvasItems) ||
    !Array.isArray(w.documentBlocks) || !Array.isArray(w.connections))) throw new Error('The backup contains an invalid workspace.')
  await flush()
  ensureGeneration(epoch)
  let last: Project | null = null, count = 0
  try {
    for (const w of workspaces) { last = await projectApi.create(w.title, 'blank', w); ensureGeneration(epoch); upsert(last); count++ }
  } catch (error) { throw new Error('Imported ' + count + ' projects before failure. ' + message(error)) }
  if (last) await activate(last)
}
export async function duplicateProject(id: string) {
  const epoch = generation
  requireOwner()
  await flush()
  const source = await projectApi.get(id)
  ensureGeneration(epoch)
  await createProject(source.title.slice(0, 193) + ' (copy)', 'blank', workspaceOf(source))
}
export async function renameProject(id: string, title: string) {
  const epoch = generation
  requireOwner()
  if (base?.id === id) { useWorkspaceStore.getState().setTitle(title.trim()); await flush(); return }
  let project = await projectApi.get(id)
  ensureGeneration(epoch)
  for (let attempt = 0; attempt < 5; attempt++) {
    try { const saved = await projectApi.save(id, project.revision, { ...workspaceOf(project), title: title.trim() }); ensureGeneration(epoch); upsert(saved); return }
    catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.project) { project = error.project; continue }
      throw error
    }
  }
  throw new Error('Project changed repeatedly. Please try again.')
}
export async function deleteProject(id: string) {
  const epoch = generation
  requireOwner()
  await flush()
  ensureGeneration(epoch)
  const active = base?.id === id
  if (active) disconnect()
  try { await projectApi.remove(id) } catch (error) { if (active) connect(id); throw error }
  ensureGeneration(epoch)
  if (active) {
    base = null
    const url = new URL(location.href)
    url.searchParams.delete('project')
    history.replaceState(null, '', url)
  }
  projects.setState(s => ({ projects: s.projects.filter(x => x.id !== id),
    ...(active ? { activeId: null, phase: 'idle' as const, dashboardOpen: true } : {}) }))
}
export async function runProjectAction(action: () => Promise<void>) {
  if (projects.getState().busy) return
  const epoch = generation
  projects.setState({ busy: true, error: '' })
  try { await action() } catch (error) { if (epoch === generation) projects.setState({ error: message(error) }) }
  finally { if (epoch === generation) projects.setState({ busy: false }) }
}
async function initialize() {
  const epoch = generation
  try {
    if (access.mode !== 'owner') {
      const project = await projectApi.get('')
      ensureGeneration(epoch); await activate(project); return
    }
    const list = await projectApi.list()
    ensureGeneration(epoch)
    projects.setState({ projects: list })
    const requested = new URL(location.href).searchParams.get('project')
    let last: string | null = null
    try { last = localStorage.getItem('synccampus.project') } catch { /* Storage may be disabled. */ }
    if (requested && !list.some(x => x.id === requested)) {
      projects.setState({ phase: 'idle', dashboardOpen: true, error: 'The linked project was not found in your account.' }); return
    }
    const id = requested ?? (list.some(x => x.id === last) ? last : null) ?? list[0]?.id
    if (id) { const project = await projectApi.get(id); ensureGeneration(epoch); await activate(project) }
    else projects.setState({ phase: 'idle', dashboardOpen: true, createOpen: true })
  } catch (error) {
    if (epoch !== generation) return
    projects.setState({ phase: 'error', dashboardOpen: access.mode === 'owner', error: message(error) })
  }
}
export function retryInitialization() { if (!base) void initialize() }
export function startProjectSync(nextAccess: ProjectAccess) {
  if (started) return
  started = true
  access = nextAccess
  configureAccess(access.mode, access.token)
  projects.setState({ accessMode: access.mode })
  const unsubscribe = useWorkspaceStore.subscribe((next, previous) => {
    if (applying || !base || access.mode === 'view') return
    if (next.title !== previous.title || next.canvasItems !== previous.canvasItems ||
      next.documentBlocks !== previous.documentBlocks || next.connections !== previous.connections || next.comments !== previous.comments) {
      projects.setState({ phase: 'saving' }); schedule()
    }
  })
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (dirty()) { event.preventDefault(); event.returnValue = '' }
  }
  const visibility = () => {
    if (document.visibilityState === 'hidden' && dirty()) void flush().catch(() => {})
    else if (document.visibilityState === 'visible' && base) void refreshCurrent(base.id)
  }
  window.addEventListener('beforeunload', beforeUnload)
  document.addEventListener('visibilitychange', visibility)
  stopListeners = () => {
    unsubscribe()
    window.removeEventListener('beforeunload', beforeUnload)
    document.removeEventListener('visibilitychange', visibility)
  }
  void initialize()
}

// Clear account data when the session ends or changes in another tab.
export function stopProjectSync(): WorkspaceSnapshot | null {
  clearClipboard()
  const recovery = dirty() ? workspace() : null
  generation++
  stopListeners?.(); stopListeners = null
  clearTimeout(timer); disconnect()
  base = null; queued = null; saving = null; started = false; polling = false
  access = { mode: 'owner' }; configureAccess('owner')
  useWorkspaceStore.getState().loadWorkspace({ title: 'Untitled', canvasItems: [], documentBlocks: [], connections: [], comments: [] })
  useWorkspaceStore.setState({ modal: null, activeTool: 'select', mode: 'split' })
  projects.setState({ projects: [], activeId: null, accessMode: 'owner', phase: 'loading', connected: false,
    error: '', dashboardOpen: false, createOpen: false, busy: false, recovery: null })
  return recovery
}

