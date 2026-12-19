import { create } from 'zustand'
import { initialCanvasItems, initialConnections, initialDocumentBlocks } from '../data/initialWorkspace'
import type { CanvasConnection, CanvasItem, DocumentBlock, ModalId, StudioTheme, ToolId, WorkspaceComment, WorkspaceMode, WorkspaceSnapshot } from '../types/workspace'

type Point = { x: number; y: number }
type WorkspaceState = {
  theme: StudioTheme
  title: string
  mode: WorkspaceMode
  activeTool: ToolId
  selectedId: string
  zoom: number
  pan: Point
  viewport: { width: number; height: number }
  modal: ModalId
  inspectorOpen: boolean
  minimapOpen: boolean
  presentationIndex: number | null
  previousMode: WorkspaceMode
  startPresentation: () => void
  stepPresentation: (delta: number) => void
  stopPresentation: () => void
  canvasItems: CanvasItem[]
  connections: CanvasConnection[]
  documentBlocks: DocumentBlock[]
  comments: WorkspaceComment[]
  past: WorkspaceSnapshot[]
  future: WorkspaceSnapshot[]
  setTheme: (theme: StudioTheme) => void
  toggleTheme: () => void
  setTitle: (title: string) => void
  setMode: (mode: WorkspaceMode) => void
  setActiveTool: (tool: ToolId) => void
  select: (id: string) => void
  setZoom: (zoom: number) => void
  setView: (zoom: number, pan: Point) => void
  setPan: (pan: Point) => void
  setViewport: (viewport: { width: number; height: number }) => void
  zoomBy: (delta: number) => void
  fitToScreen: () => void
  setModal: (modal: ModalId) => void
  toggleInspector: () => void
  toggleMinimap: () => void
  updateCanvasItem: (id: string, patch: Partial<CanvasItem>, record?: boolean) => void
  checkpoint: () => void
  addCanvasItem: (kind: CanvasItem['kind'], x: number, y: number) => string
  addConnection: (from: string, to: string) => void
  updateConnection: (id: string, patch: Partial<CanvasConnection>) => void
  updateDocumentBlock: (id: string, text: string) => void
  addDocumentBlock: (block?: Omit<DocumentBlock, 'id'>) => string
  replaceDocumentBlocks: (blocks: DocumentBlock[]) => void
  addComment: (targetId: string, text: string) => void
  deleteSelection: () => void
  loadWorkspace: (workspace: WorkspaceSnapshot) => void
  undo: () => void
  redo: () => void
}

const makeId = () => globalThis.crypto?.randomUUID?.() ?? 'item-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9)
const clampZoom = (zoom: number) => Math.min(400, Math.max(25, Math.round(zoom / 5) * 5))
const snapshot = (state: Pick<WorkspaceState, 'title' | 'canvasItems' | 'documentBlocks' | 'connections' | 'comments'>): WorkspaceSnapshot => ({
  title: state.title,
  canvasItems: state.canvasItems.map((item) => ({ ...item })),
  documentBlocks: state.documentBlocks.map((block) => ({ ...block })),
  connections: state.connections.map((connection) => ({ ...connection })),
  comments: state.comments.map((comment) => ({ ...comment })),
})
const history = (state: WorkspaceState) => ({ past: [...state.past, snapshot(state)].slice(-50), future: [] })

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  theme: 'dark',
  title: 'Product studio',
  mode: 'split',
  activeTool: 'select',
  selectedId: 'prototype',
  zoom: 60,
  pan: { x: 0, y: 0 },
  viewport: { width: 0, height: 0 },
  modal: null,
  inspectorOpen: true,
  minimapOpen: true,
  presentationIndex: null,
  previousMode: 'split',
  canvasItems: initialCanvasItems,
  connections: initialConnections,
  documentBlocks: initialDocumentBlocks,
  comments: [],
  past: [],
  future: [],
  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  setTitle: (title) => set((state) => ({ title, ...history(state) })),
  setMode: (mode) => set({ mode }),
  setActiveTool: (activeTool) => set({ activeTool }),
  select: (selectedId) => set({ selectedId }),
  setZoom: (zoom) => set((state) => {
    const next = clampZoom(zoom)
    const ratio = next / state.zoom
    return { zoom: next, pan: { x: (state.pan.x + state.viewport.width * .04) * ratio - state.viewport.width * .04, y: (state.pan.y + state.viewport.height * .01) * ratio - state.viewport.height * .01 } }
  }),
  setView: (zoom, pan) => set({ zoom: clampZoom(zoom), pan }),
  setPan: (pan) => set({ pan }),
  setViewport: (viewport) => set({ viewport }),
  zoomBy: (delta) => get().setZoom(get().zoom + delta),
  fitToScreen: () => set((state) => {
    if (!state.canvasItems.length || !state.viewport.width || !state.viewport.height) return { zoom: 100, pan: { x: 0, y: 0 } }
    const left = Math.min(...state.canvasItems.map((item) => item.x))
    const top = Math.min(...state.canvasItems.map((item) => item.y))
    const right = Math.max(...state.canvasItems.map((item) => item.x + item.width))
    const bottom = Math.max(...state.canvasItems.map((item) => item.y + item.height))
    const zoom = clampZoom(Math.min((state.viewport.width - 64) / Math.max(1, right - left), (state.viewport.height - 64) / Math.max(1, bottom - top)) * 100)
    const scale = zoom / 100
    return { zoom, pan: { x: -state.viewport.width * .04 - ((left + right) / 2 - 500) * scale, y: -state.viewport.height * .01 - ((top + bottom) / 2 - 340) * scale } }
  }),
  setModal: (modal) => set({ modal }),
  toggleInspector: () => set((state) => ({ inspectorOpen: !state.inspectorOpen })),
  toggleMinimap: () => set((state) => ({ minimapOpen: !state.minimapOpen })),
  startPresentation: () => {
    if (!get().canvasItems.some(i => i.kind === 'frame')) return
    set({ previousMode: get().mode, mode: 'canvas', presentationIndex: 0 })
    setTimeout(() => get().stepPresentation(0), 50)
  },
  stepPresentation: (delta) => {
    const state = get(), frames = state.canvasItems.filter(i => i.kind === 'frame')
    if (state.presentationIndex === null || !frames.length) return
    const index = Math.max(0, Math.min(frames.length - 1, state.presentationIndex + delta)), frame = frames[index]
    const zoom = clampZoom(Math.min((state.viewport.width - 80) / frame.width, (state.viewport.height - 80) / frame.height) * 100)
    const scale = zoom / 100
    set({ presentationIndex: index, zoom, pan: {
      x: -state.viewport.width * .04 - (frame.x + frame.width / 2 - 500) * scale,
      y: -state.viewport.height * .01 - (frame.y + frame.height / 2 - 340) * scale,
    } })
  },
  stopPresentation: () => set(state => ({ presentationIndex: null, mode: state.previousMode })),
  checkpoint: () => set((state) => history(state)),
  updateCanvasItem: (id, patch, record = true) => set((state) => ({
    canvasItems: state.canvasItems.map((item) => item.id === id ? { ...item, ...patch } : item),
    ...(record ? history(state) : {}),
  })),
  addCanvasItem: (kind, x, y) => {
    const id = makeId()
    const item: CanvasItem = { id, kind, x, y, width: kind === 'frame' ? 420 : kind === 'text' ? 190 : 170, height: kind === 'frame' ? 260 : kind === 'text' ? 70 : 110,
      title: kind === 'frame' ? 'New frame' : kind === 'sticky' ? 'New note' : kind === 'text' ? 'New text' : 'New shape',
      ...(kind === 'shape' ? { shape: 'rectangle' as const } : {}),
      description: kind === 'sticky' ? 'Add a comment in the inspector.' : '', color: kind === 'sticky' ? 'amber' : 'violet' }
    set((state) => ({ canvasItems: [...state.canvasItems, item], selectedId: id, activeTool: 'select', ...history(state) }))
    return id
  },
  addConnection: (from, to) => set((state) => {
    if (from === to || !state.canvasItems.some((item) => item.id === from) || !state.canvasItems.some((item) => item.id === to) || state.connections.some((connection) => connection.from === from && connection.to === to)) return state
    return { connections: [...state.connections, { id: makeId(), from, to, type: 'curved', lineStyle: 'solid', width: 2.5, arrow: true }], activeTool: 'select', ...history(state) }
  }),
  updateConnection: (id, patch) => set((state) => ({
    connections: state.connections.map(connection => connection.id === id ? { ...connection, ...patch } : connection), ...history(state),
  })),
  updateDocumentBlock: (id, text) => set((state) => ({
    documentBlocks: state.documentBlocks.map((block) => block.id === id ? { ...block, text } : block), ...history(state),
  })),
  addDocumentBlock: (block) => {
    const id = makeId()
    set((state) => ({ documentBlocks: [...state.documentBlocks, { id, ...(block ?? { type: 'paragraph' as const, text: 'New paragraph' }) }], selectedId: id, ...history(state) }))
    return id
  },
  replaceDocumentBlocks: (documentBlocks) => set((state) => ({ documentBlocks, comments: state.comments.filter(c => state.canvasItems.some(i => i.id === c.targetId) || documentBlocks.some(b => b.id === c.targetId)), ...history(state) })),
  addComment: (targetId, text) => set((state) => {
    if (!text.trim() || (!state.canvasItems.some(x => x.id === targetId) && !state.documentBlocks.some(x => x.id === targetId))) return state
    return { comments: [...state.comments, { id: makeId(), targetId, text: text.trim(), createdAt: new Date().toISOString() }], ...history(state) }
  }),
  deleteSelection: () => set((state) => {
    const id = state.selectedId
    if (state.connections.some(x => x.id === id)) return { connections: state.connections.filter(x => x.id !== id), selectedId: '', ...history(state) }
    if (!id || (!state.canvasItems.some(x => x.id === id) && !state.documentBlocks.some(x => x.id === id))) return state
    return { canvasItems: state.canvasItems.filter(x => x.id !== id), documentBlocks: state.documentBlocks.filter(x => x.id !== id),
      connections: state.connections.filter(x => x.from !== id && x.to !== id), comments: state.comments.filter(x => x.targetId !== id),
      selectedId: '', ...history(state) }
  }),
  loadWorkspace: (workspace) => set({ ...snapshot({ ...workspace, comments: workspace.comments ?? [] }), selectedId: '', past: [], future: [], presentationIndex: null, pan: { x: 0, y: 0 } }),
  undo: () => set((state) => {
    const previous = state.past.at(-1)
    if (!previous) return state
    return { ...previous, past: state.past.slice(0, -1), future: [snapshot(state), ...state.future] }
  }),
  redo: () => set((state) => {
    const next = state.future[0]
    if (!next) return state
    return { ...next, past: [...state.past, snapshot(state)].slice(-50), future: state.future.slice(1) }
  }),
}))

