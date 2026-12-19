import type { ProjectTemplate } from '../types/project'
import type { CanvasItem, DocumentBlock, WorkspaceSnapshot } from '../types/workspace'
import { initialCanvasItems, initialConnections, initialDocumentBlocks } from './initialWorkspace'

export const templateOptions: { id: ProjectTemplate; label: string }[] = [
  { id: 'blank', label: 'Blank project' },
  { id: 'studio', label: 'Product studio' },
  { id: 'architecture', label: 'System architecture + RFC' },
  { id: 'kanban', label: 'Sprint board + meeting notes' },
  { id: 'wireframe', label: 'User flow + PRD' },
  { id: 'mindmap', label: 'Mind map' },
]
export function createTemplate(title: string, template: ProjectTemplate): WorkspaceSnapshot {
  if (template === 'studio') return { title, canvasItems: initialCanvasItems.map(i => ({ ...i })),
    connections: initialConnections.map(i => ({ ...i })), documentBlocks: initialDocumentBlocks.map(i => ({ ...i })), comments: [] }
  const canvasItems: CanvasItem[] = [], documentBlocks: DocumentBlock[] = []
  const connections: WorkspaceSnapshot['connections'] = []
  const node = (name: string, x: number, y: number, shape: CanvasItem['shape'] = 'rounded', color: CanvasItem['color'] = 'violet') => {
    const id = crypto.randomUUID()
    canvasItems.push({ id, title: name, description: '', kind: 'shape', x, y, width: 165, height: 90, shape, color })
    return id
  }
  const link = (from: string, to: string) => connections.push({ id: crypto.randomUUID(), from, to, type: 'curved', arrow: true })
  const headings: Record<Exclude<ProjectTemplate, 'blank' | 'studio'>, string[]> = {
    architecture: ['Context', 'Proposed architecture', 'Alternatives', 'Risks and rollout'],
    kanban: ['Meeting agenda', 'Decisions', 'Action items', 'Next sprint'],
    wireframe: ['Problem statement', 'Goals and audience', 'User journey', 'Success metrics'],
    mindmap: ['Central idea', 'Key themes', 'Questions', 'Next steps'],
  }
  if (template !== 'blank') {
    if (template === 'architecture') {
      const a = node('Client', 120, 260, 'rounded', 'blue'), b = node('API gateway', 365, 260), c = node('Database', 610, 260, 'pill', 'mint')
      link(a, b); link(b, c)
    } else if (template === 'kanban') {
      node('To do', 100, 180, 'rounded', 'blue'); node('In progress', 365, 180, 'rounded', 'amber'); node('Done', 630, 180, 'rounded', 'mint')
    } else if (template === 'wireframe') {
      const a = node('Discover', 100, 260, 'rounded', 'blue'), b = node('Choose', 360, 260, 'diamond'), c = node('Confirm', 620, 260, 'rounded', 'mint')
      link(a, b); link(b, c)
    } else {
      const center = node('Central idea', 400, 270, 'pill')
      for (const [name, x, y, color] of [['Theme 1', 120, 140, 'blue'], ['Theme 2', 680, 140, 'mint'], ['Theme 3', 680, 400, 'amber']] as const) {
        link(center, node(name, x, y, 'rounded', color))
      }
    }
    documentBlocks.push({ id: crypto.randomUUID(), type: 'title', text: title })
    for (const heading of headings[template]) documentBlocks.push({ id: crypto.randomUUID(), type: 'heading', text: heading },
      { id: crypto.randomUUID(), type: heading === 'Action items' ? 'checklist' : 'paragraph', text: 'Add your notes here.' })
  } else documentBlocks.push({ id: crypto.randomUUID(), type: 'title', text: title })
  return { title, canvasItems, documentBlocks, connections, comments: [] }
}
