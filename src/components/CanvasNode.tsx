import { memo } from 'react'
import type { CSSProperties } from 'react'
import { Circle, FileText } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { nodeColors } from '../lib/canvasStyle'
import type { CanvasItem, ShapeType, StudioTheme } from '../types/workspace'

const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
function ShapeOutline({ shape, fill, stroke, width, dash }: { shape: ShapeType; fill: string; stroke: string; width: number; dash?: string }) {
  const common = { fill, stroke, strokeWidth: width, strokeDasharray: dash, vectorEffect: 'non-scaling-stroke' as const }
  return <svg className="node-outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {shape === 'ellipse' ? <ellipse cx="50" cy="50" rx="48" ry="47" {...common} />
      : shape === 'diamond' ? <polygon points="50,2 98,50 50,98 2,50" {...common} />
      : shape === 'hexagon' ? <polygon points="22,2 78,2 98,50 78,98 22,98 2,50" {...common} />
      : <rect x="2" y="2" width="96" height="96" rx={shape === 'pill' ? 45 : shape === 'rounded' ? 12 : 1} {...common} />}
  </svg>
}
export const CanvasNode = memo(function CanvasNode({ item, selected, theme }: { item: CanvasItem; selected: boolean; theme: StudioTheme }) {
  const select = useWorkspaceStore(s => s.select)
  const { fill, stroke, ink } = nodeColors(item, theme)
  const shaped = item.kind === 'shape' || !!item.shape
  const style = {
    left: item.x, top: item.y, width: item.width, height: item.height, opacity: item.opacity ?? 1,
    '--node-fill': fill, '--node-stroke': stroke, '--node-ink': ink,
    '--node-width': (item.strokeWidth ?? 2) + 'px',
    borderStyle: item.lineStyle === 'dashed' ? 'dashed' : item.lineStyle === 'dotted' ? 'dotted' : 'solid',
  } as CSSProperties
  const dash = item.lineStyle === 'dashed' ? '7 4' : item.lineStyle === 'dotted' ? '2 4' : undefined
  return <button data-canvas-id={item.id} className={'canvas-card card-' + item.color + ' kind-' + item.kind + (shaped ? ' shaped-node' : '') + (selected ? ' canvas-card-selected' : '')}
    style={style} onClick={event => { if (event.detail === 0) select(item.id) }} aria-pressed={selected} aria-label={item.title || 'Canvas object'}>
    {item.kind === 'frame' ? <span className="frame-label">{item.title}</span> : shaped ? <><ShapeOutline shape={item.shape ?? 'rectangle'} fill={fill} stroke={stroke} width={item.strokeWidth ?? 2} dash={dash} />
      <span className="shaped-content"><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</span></>
    : item.kind === 'prototype' ? <>
      <span className="prototype-top"><span className="prototype-brand"><span className="prototype-mark" /> <b>studio</b></span><span className="prototype-top-actions"><Circle size={9} /><Circle size={9} /><Circle size={9} /></span></span>
      <span className="prototype-copy"><strong>{item.title}</strong><span>{item.description}</span></span>
    </> : item.kind === 'sticky' ? <><span className="sticky-cap">{item.title}</span><span className="sticky-quote">{item.description}</span></>
      : item.kind === 'text' ? <span className="board-card-title">{item.title}</span>
      : <><span className="board-card-top"><span className="card-icon"><FileText size={15} /></span></span>
        <span className="board-card-title">{item.title}</span><span className="board-card-description">{item.description}</span></>}
    {selected && handles.map(handle => <i key={handle} data-resize={handle} className={'selection-handle handle-' + handle} />)}
  </button>
})


