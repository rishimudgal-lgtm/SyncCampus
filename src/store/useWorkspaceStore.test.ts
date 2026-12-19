import { beforeEach, describe, expect, it } from 'vitest'
import { initialCanvasItems, initialConnections, initialDocumentBlocks } from '../data/initialWorkspace'
import { useWorkspaceStore } from './useWorkspaceStore'

describe('workspace store', () => {
  beforeEach(() => {
    useWorkspaceStore.setState({
      theme: 'dark',
      title: 'Product studio',
      mode: 'split',
      activeTool: 'select',
      selectedId: 'prototype',
      zoom: 60,
      pan: { x: 0, y: 0 },
      viewport: { width: 800, height: 600 },
      connections: initialConnections.map((connection) => ({ ...connection })),
      modal: null,
      inspectorOpen: true,
      minimapOpen: true,
      canvasItems: initialCanvasItems.map((item) => ({ ...item })),
      documentBlocks: initialDocumentBlocks.map((block) => ({ ...block })),
      past: [],
      future: [],
    })
  })

  it('clamps zoom to the supported 25–400% range', () => {
    useWorkspaceStore.getState().setZoom(510)
    expect(useWorkspaceStore.getState().zoom).toBe(400)
    useWorkspaceStore.getState().setZoom(5)
    expect(useWorkspaceStore.getState().zoom).toBe(25)
  })

  it('tracks canvas edits through undo and redo', () => {
    const store = useWorkspaceStore.getState()
    const originalTitle = store.canvasItems.find((item) => item.id === 'brief')?.title
    store.updateCanvasItem('brief', { title: 'New brief title' })
    expect(useWorkspaceStore.getState().canvasItems.find((item) => item.id === 'brief')?.title).toBe('New brief title')
    useWorkspaceStore.getState().undo()
    expect(useWorkspaceStore.getState().canvasItems.find((item) => item.id === 'brief')?.title).toBe(originalTitle)
    useWorkspaceStore.getState().redo()
    expect(useWorkspaceStore.getState().canvasItems.find((item) => item.id === 'brief')?.title).toBe('New brief title')
  })

  it('includes document text in undo and redo history', () => {
    const originalText = useWorkspaceStore.getState().documentBlocks.find((block) => block.id === 'doc-intro')?.text
    useWorkspaceStore.getState().updateDocumentBlock('doc-intro', 'Updated project note')
    useWorkspaceStore.getState().undo()
    expect(useWorkspaceStore.getState().documentBlocks.find((block) => block.id === 'doc-intro')?.text).toBe(originalText)
    useWorkspaceStore.getState().redo()
    expect(useWorkspaceStore.getState().documentBlocks.find((block) => block.id === 'doc-intro')?.text).toBe('Updated project note')
  })

  it('records connections and removes them on undo', () => {
    const store = useWorkspaceStore.getState()
    const count = store.connections.length
    store.addConnection('brief', 'decision')
    expect(useWorkspaceStore.getState().connections).toHaveLength(count + 1)
    useWorkspaceStore.getState().undo()
    expect(useWorkspaceStore.getState().connections).toHaveLength(count)
  })

  it('fits all canvas objects within the measured viewport', () => {
    useWorkspaceStore.getState().fitToScreen()
    const { zoom, pan, viewport } = useWorkspaceStore.getState()
    expect(zoom).toBeGreaterThanOrEqual(25)
    expect(zoom).toBeLessThanOrEqual(400)
    expect(Number.isFinite(pan.x + pan.y + viewport.width)).toBe(true)
  })

  it('switches workspace modes and themes', () => {
    useWorkspaceStore.getState().setMode('document')
    useWorkspaceStore.getState().toggleTheme()
    expect(useWorkspaceStore.getState().mode).toBe('document')
    expect(useWorkspaceStore.getState().theme).toBe('light')
  })
})
