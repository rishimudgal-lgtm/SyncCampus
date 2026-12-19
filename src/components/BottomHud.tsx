import { ChevronDown, Eye, Keyboard, Map as MapIcon, Maximize2, Minus, Plus } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'

const zoomLevels = Array.from({ length: 76 }, (_, index) => 25 + index * 5)

export function BottomHud() {
  const zoom = useWorkspaceStore((state) => state.zoom)
  const zoomBy = useWorkspaceStore((state) => state.zoomBy)
  const setZoom = useWorkspaceStore((state) => state.setZoom)
  const fitToScreen = useWorkspaceStore((state) => state.fitToScreen)
  const setModal = useWorkspaceStore((state) => state.setModal)
  const minimapOpen = useWorkspaceStore((state) => state.minimapOpen)
  const toggleMinimap = useWorkspaceStore((state) => state.toggleMinimap)
  const items = useWorkspaceStore((state) => state.canvasItems)
  const selectedId = useWorkspaceStore((state) => state.selectedId)
  const select = useWorkspaceStore((state) => state.select)
  const mode = useWorkspaceStore((state) => state.mode)
  const pan = useWorkspaceStore((state) => state.pan)
  const viewport = useWorkspaceStore((state) => state.viewport)
  const setPan = useWorkspaceStore((state) => state.setPan)
  const scale = zoom / 100
  const centerX = 500 + (-viewport.width * .04 - pan.x) / scale
  const centerY = 340 + (-viewport.height * .01 - pan.y) / scale
  const viewWidth = Math.max(1, viewport.width / scale)
  const viewHeight = Math.max(1, viewport.height / scale)
  const left = Math.min(centerX - viewWidth / 2, ...items.map((item) => item.x)) - 20
  const top = Math.min(centerY - viewHeight / 2, ...items.map((item) => item.y)) - 20
  const right = Math.max(centerX + viewWidth / 2, ...items.map((item) => item.x + item.width)) + 20
  const bottom = Math.max(centerY + viewHeight / 2, ...items.map((item) => item.y + item.height)) + 20
  const factor = Math.min(216 / (right - left), 124 / (bottom - top))
  const offsetX = (220 - (right - left) * factor) / 2
  const offsetY = (128 - (bottom - top) * factor) / 2
  const mx = (x: number) => offsetX + (x - left) * factor
  const my = (y: number) => offsetY + (y - top) * factor

  if (mode === 'document') return <div className="bottom-hud document-hud"><button className="shortcut-trigger" onClick={() => setModal('shortcuts')}><Keyboard size={14} /><span>Shortcuts</span><kbd>?</kbd></button></div>
  return <>
    <div className="bottom-hud">
      <div className="zoom-stepper"><button aria-label="Zoom out" onClick={() => zoomBy(-10)}><Minus size={14} /></button><select aria-label="Zoom percentage" value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>{zoomLevels.map((level) => <option key={level} value={level}>{level}%</option>)}</select><ChevronDown className="zoom-chevron" size={12} /><button aria-label="Zoom in" onClick={() => zoomBy(10)}><Plus size={14} /></button></div>
      <span className="hud-divider" /><button className="fit-button" onClick={fitToScreen}><Maximize2 size={13} /><span>Fit</span></button>
      <span className="hud-divider" /><button className="shortcut-trigger" onClick={() => setModal('shortcuts')}><Keyboard size={14} /><span>Shortcuts</span><kbd>?</kbd></button>
    </div>
    <button className={'minimap-toggle ' + (minimapOpen ? 'is-open' : '')} aria-label={(minimapOpen ? 'Hide' : 'Show') + ' mini-map'} title="Mini-map" onClick={toggleMinimap}><MapIcon size={14} /><span>Map</span></button>
    {minimapOpen && <div className="minimap-panel"><div className="minimap-heading"><span>OVERVIEW</span><span><Eye size={11} /> LIVE</span></div>
      <svg className="minimap-svg" viewBox="0 0 220 128" aria-label="Canvas mini-map" onPointerDown={(event) => {
        const matrix = event.currentTarget.getScreenCTM()
        if (!matrix) return
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
        const x = (point.x - offsetX) / factor + left
        const y = (point.y - offsetY) / factor + top
        setPan({ x: -viewport.width * .04 - (x - 500) * scale, y: -viewport.height * .01 - (y - 340) * scale })
      }}>
        {items.map((item) => <rect key={item.id} className={'minimap-item mini-' + item.color + (selectedId === item.id ? ' mini-selected' : '')} x={mx(item.x)} y={my(item.y)} width={Math.max(2, item.width * factor)} height={Math.max(2, item.height * factor)} rx="2" role="button" tabIndex={0} aria-label={'Select ' + item.title}
          onPointerDown={(event) => { event.stopPropagation(); select(item.id) }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(item.id) } }} />)}
        <rect className="minimap-viewport" x={mx(centerX - viewWidth / 2)} y={my(centerY - viewHeight / 2)} width={viewWidth * factor} height={viewHeight * factor} rx="4" />
      </svg><div className="minimap-foot"><span><i /> Current view</span><span>{items.length} objects</span></div>
    </div>}
  </>
}
