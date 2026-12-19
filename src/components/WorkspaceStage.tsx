import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { Maximize2 } from 'lucide-react'
import { DocumentStudio } from './DocumentStudio'
import { SplitDivider } from './SplitDivider'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import type { CanvasItem } from '../types/workspace'
import { useProjectStore } from '../store/useProjectStore'
import { ToolRail } from './ToolRail'
import { CanvasNode } from './CanvasNode'
import { connectorPath, isHex } from '../lib/canvasStyle'

type Gesture = { kind: 'pan' | 'move' | 'resize'; pointer: number; startX: number; startY: number; panX: number; panY: number; item?: CanvasItem; handle?: string; changed?: boolean }

function CanvasSurface() {
  const theme = useWorkspaceStore(state => state.theme)
  const items = useWorkspaceStore((state) => state.canvasItems)
  const connections = useWorkspaceStore((state) => state.connections)
  const selectedId = useWorkspaceStore((state) => state.selectedId)
  const zoom = useWorkspaceStore((state) => state.zoom)
  const pan = useWorkspaceStore((state) => state.pan)
  const tool = useWorkspaceStore((state) => state.activeTool)
  const viewport = useRef<HTMLDivElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const space = useRef(false)
  const [connectionStart, setConnectionStart] = useState<string | null>(null)

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => useWorkspaceStore.getState().setViewport({ width: element.clientWidth, height: element.clientHeight })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLElement && event.target.isContentEditable)) return
      space.current = true
      event.preventDefault()
    }
    const up = (event: KeyboardEvent) => { if (event.code === 'Space') space.current = false }
    const blur = () => { space.current = false; gesture.current = null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])

  useEffect(() => { if (tool !== 'connector') setConnectionStart(null) }, [tool])

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const state = useWorkspaceStore.getState()
      const rect = element.getBoundingClientRect()
      const next = Math.min(400, Math.max(25, Math.round((state.zoom * Math.exp(-event.deltaY * .002)) / 5) * 5))
      const ratio = next / state.zoom
      const x = event.clientX - rect.left - rect.width * .54
      const y = event.clientY - rect.top - rect.height * .51
      state.setView(next, { x: x - (x - state.pan.x) * ratio, y: y - (y - state.pan.y) * ratio })
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [])

  const pointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return
    const state = useWorkspaceStore.getState()
    const target = event.target as Element
    const id = target.closest<HTMLElement>('[data-canvas-id]')?.dataset.canvasId
    const handle = target.closest<HTMLElement>('[data-resize]')?.dataset.resize
    const connectionId = target.closest('[data-connection-id]')?.getAttribute('data-connection-id')
    if (connectionId && event.button === 0 && !space.current && state.activeTool === 'select') { state.select(connectionId); return }
    const item = state.canvasItems.find((candidate) => candidate.id === id)
    if (event.button === 1 || space.current || state.activeTool === 'hand') {
      event.preventDefault()
      gesture.current = { kind: 'pan', pointer: event.pointerId, startX: event.clientX, startY: event.clientY, panX: state.pan.x, panY: state.pan.y }
    } else if (useProjectStore.getState().accessMode === 'view') {
      state.select(connectionId ?? item?.id ?? '')
      return
    } else if (state.activeTool === 'connector') {
      if (item && !connectionStart) { setConnectionStart(item.id); state.select(item.id) }
      else if (item && connectionStart) { state.addConnection(connectionStart, item.id); setConnectionStart(null) }
      return
    } else if (state.activeTool === 'shape' || state.activeTool === 'text' || state.activeTool === 'comment' || state.activeTool === 'sticky' || state.activeTool === 'frame') {
      const rect = board.current?.getBoundingClientRect()
      if (!rect) return
      state.addCanvasItem(state.activeTool === 'comment' ? 'sticky' : state.activeTool, (event.clientX - rect.left) / (state.zoom / 100), (event.clientY - rect.top) / (state.zoom / 100))
      return
    } else if (item) {
      state.select(item.id)
      gesture.current = { kind: handle ? 'resize' : 'move', pointer: event.pointerId, startX: event.clientX, startY: event.clientY, panX: state.pan.x, panY: state.pan.y, item: { ...item }, handle }
    } else { state.select(''); return }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const pointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current || current.pointer !== event.pointerId) return
    const state = useWorkspaceStore.getState()
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (current.kind === 'pan') { state.setPan({ x: current.panX + dx, y: current.panY + dy }); return }
    if (!current.item || (!current.changed && Math.hypot(dx, dy) < 3)) return
    if (!current.changed) { state.checkpoint(); current.changed = true }
    const item = current.item
    const x = dx / (state.zoom / 100)
    const y = dy / (state.zoom / 100)
    if (current.kind === 'move') state.updateCanvasItem(item.id, { x: item.x + x, y: item.y + y }, false)
    else {
      const h = current.handle ?? ''
      const left = h.includes('w') ? Math.min(x, item.width - 24) : 0
      const top = h.includes('n') ? Math.min(y, item.height - 24) : 0
      const width = Math.max(24, item.width + (h.includes('e') ? x : 0) - left)
      const height = Math.max(24, item.height + (h.includes('s') ? y : 0) - top)
      state.updateCanvasItem(item.id, { x: item.x + left, y: item.y + top, width, height }, false)
    }
  }
  const end = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (gesture.current?.pointer === event.pointerId) gesture.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const gridSize = Math.max(5, 18 * zoom / 100)
  const boardStyle: CSSProperties = { width: 1000, height: 680, transform: 'translate(calc(-50% + ' + pan.x + 'px), calc(-50% + ' + pan.y + 'px)) scale(' + zoom / 100 + ')' }
  return <section className="canvas-pane" aria-label="Canvas workspace">
    <div className="pane-header"><div className="pane-crumbs"><span className="crumb-dot" /><span>Product studio</span><b>Exploration board</b><span className="draft-pill">Draft</span></div>
      <button className="pane-menu" aria-label="Fit canvas to screen" title="Fit canvas to screen" onClick={() => useWorkspaceStore.getState().fitToScreen()}><Maximize2 size={16} /></button></div>
    <div ref={viewport} className={'canvas-viewport tool-' + tool} style={{ backgroundSize: gridSize + 'px ' + gridSize + 'px', backgroundPosition: 'calc(54% + ' + pan.x + 'px) calc(51% + ' + pan.y + 'px)' }}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={end} onPointerCancel={end}>
      <div className="canvas-wash" />
      <div ref={board} className="canvas-board" style={boardStyle}>
        <div className="board-label"><span className="eyebrow-dot" /> THE EARLY THOUGHTS <span>· {items.length} objects</span></div>
          {items.filter(i => i.kind === 'frame').map(item => <CanvasNode key={item.id} item={item} theme={theme} selected={selectedId === item.id} />)}
        <svg className="connector-layer" width="1000" height="680" aria-label="Canvas connectors">{connections.map((connection, index) => {
            const from = items.find(item => item.id === connection.from), to = items.find(item => item.id === connection.to)
            if (!from || !to) return null
            const color = isHex(connection.color) ? connection.color! : theme === 'light' ? '#475569' : '#a5b4fc'
            const path = connectorPath(from, to, connection.type)
            const width = Math.min(8, Math.max(1, connection.width ?? 2.5))
            const selected = selectedId === connection.id
            const dash = connection.lineStyle === 'dashed' ? '8 5' : connection.lineStyle === 'dotted' ? '2 5' : undefined
            return <g key={connection.id} data-connection-id={connection.id} tabIndex={0} role="button" aria-label="Select connector"
              onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); useWorkspaceStore.getState().select(connection.id) } }}>
              <defs><marker id={'arrow-' + index} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" style={{ fill: color, stroke: 'none' }} /></marker></defs>
              {selected && <path d={path} style={{ stroke: '#8b5cf6', strokeWidth: width + 4, strokeDasharray: 'none', opacity: .45 }} />}
              <path className="connector-hit" d={path} style={{ stroke: 'transparent', strokeWidth: 16, strokeDasharray: 'none' }} />
              <path d={path} style={{ stroke: color, strokeWidth: width, strokeDasharray: dash ?? 'none' }}
                markerEnd={connection.arrow === false ? undefined : 'url(#arrow-' + index + ')'} />
            </g>
          })}
        </svg>
        {items.filter(i => i.kind !== 'frame').map((item) => <CanvasNode key={item.id} item={item} theme={theme} selected={selectedId === item.id} />)}
      </div>
      <div className="canvas-hint">{connectionStart ? 'Choose a second object' : <><span className="hint-key">Space</span> to pan <span className="hint-separator">·</span> <span className="hint-key">Ctrl / ⌘</span> + scroll to zoom</>}</div>
    </div>
  </section>
}

export function WorkspaceStage() {
  const mode = useWorkspaceStore((state) => state.mode)
  const readOnly = useProjectStore(s => s.accessMode === 'view')
  const presenting = useWorkspaceStore(s => s.presentationIndex !== null)
  const [canvasShare, setCanvasShare] = useState(61)
  return <main className={'workspace-stage mode-' + mode} style={{ '--canvas-share': canvasShare + '%' } as CSSProperties}>{mode !== 'document' && !readOnly && !presenting && <ToolRail />}{mode !== 'document' && <CanvasSurface />}{mode === 'split' && <SplitDivider value={canvasShare} onChange={setCanvasShare} />}{mode !== 'canvas' && <DocumentStudio />}</main>
}

