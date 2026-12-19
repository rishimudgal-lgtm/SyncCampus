import { useWorkspaceStore } from '../store/useWorkspaceStore'
import type { CanvasItem } from '../types/workspace'

let copied: CanvasItem | null = null
export function copySelection() {
  const s = useWorkspaceStore.getState()
  const item = s.canvasItems.find(i => i.id === s.selectedId)
  if (!item) return false
  copied = { ...item }
  return true
}
export function pasteSelection() {
  if (!copied) return false
  const s = useWorkspaceStore.getState()
  const item = copied
  const id = s.addCanvasItem(item.kind, item.x + 24, item.y + 24)
  s.updateCanvasItem(id, { ...item, id, x: item.x + 24, y: item.y + 24 }, false)
  copied = { ...item, x: item.x + 24, y: item.y + 24 }
  return true
}
export function clearClipboard() { copied = null }
