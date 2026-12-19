import { useMemo } from 'react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { canvasSvg } from '../lib/canvasExport'

export function CanvasReference({ itemId, label }: { itemId?: string; label: string }) {
  const items = useWorkspaceStore(s => s.canvasItems)
  const connections = useWorkspaceStore(s => s.connections)
  const theme = useWorkspaceStore(s => s.theme)
  const item = items.find(i => i.id === itemId)
  const image = useMemo(() => {
    if (!item) return ''
    const region = items.filter(i => i.x >= item.x && i.y >= item.y && i.x + i.width <= item.x + item.width && i.y + i.height <= item.y + item.height)
    const ids = new Set(region.map(i => i.id))
    const shifted = region.map(i => ({ ...i, x: i.x - item.x, y: i.y - item.y }))
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(canvasSvg(shifted, connections.filter(c => ids.has(c.from) && ids.has(c.to)), theme))
  }, [item, items, connections, theme])
  if (!item) return <span>Canvas reference unavailable</span>
  return <button className="doc-snapshot" onClick={() => {
    const s = useWorkspaceStore.getState()
    s.setMode('split'); s.select(item.id)
    const scale = s.zoom / 100
    s.setView(s.zoom, { x: -s.viewport.width * .04 - (item.x + item.width / 2 - 500) * scale,
      y: -s.viewport.height * .01 - (item.y + item.height / 2 - 340) * scale })
  }}><img src={image} alt="" /><span>{label || item.title} · Open on canvas</span></button>
}
