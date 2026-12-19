import { Frame, Hand, MessageCircle, MousePointer2, StickyNote, Shapes, Type, Waypoints } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import type { ToolId } from '../types/workspace'

const tools: { id: ToolId; label: string; shortcut: string; icon: typeof MousePointer2 }[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'hand', label: 'Pan canvas', shortcut: 'H', icon: Hand },
  { id: 'comment', label: 'Comment', shortcut: 'C', icon: MessageCircle },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { id: 'shape', label: 'Shape', shortcut: 'R', icon: Shapes },
  { id: 'connector', label: 'Connector', shortcut: 'A', icon: Waypoints },
  { id: 'sticky', label: 'Sticky note', shortcut: 'S', icon: StickyNote },
  { id: 'frame', label: 'Frame', shortcut: 'F', icon: Frame },
]

export function ToolRail() {
  const activeTool = useWorkspaceStore((state) => state.activeTool)
  const setActiveTool = useWorkspaceStore((state) => state.setActiveTool)
  const setModal = useWorkspaceStore((state) => state.setModal)

  return (
    <aside className="tool-rail" aria-label="Canvas tools">
      {tools.map(({ id, label, shortcut, icon: Icon }, index) => (
        <div className={index === 2 ? 'tool-with-divider' : undefined} key={id}>
          <button className={`tool-button ${activeTool === id ? 'tool-active' : ''}`} aria-label={label} aria-pressed={activeTool === id} title={`${label} (${shortcut})`} onClick={() => setActiveTool(id)}>
            <Icon size={18} strokeWidth={1.8} />
            <kbd>{shortcut}</kbd>
          </button>
        </div>
      ))}
      <span className="rail-spacer" />
      <button className="rail-help" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setModal('shortcuts')}>?</button>
    </aside>
  )
}
