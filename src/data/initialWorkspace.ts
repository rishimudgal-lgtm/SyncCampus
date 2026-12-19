import type { CanvasItem, DocumentBlock } from '../types/workspace'

export const initialCanvasItems: CanvasItem[] = [
  {
    id: 'brief', title: 'Project brief', kind: 'board', x: 70, y: 82, width: 210, height: 132,
    description: 'The north star, audience, and principles behind the next product experience.', color: 'neutral',
  },
  {
    id: 'insight', title: 'A calmer way to plan', kind: 'sticky', x: 320, y: 100, width: 160, height: 114,
    description: '“The best tools make room for the work, not the interface.”', color: 'amber',
  },
  {
    id: 'system', title: 'Design system', kind: 'board', x: 525, y: 62, width: 212, height: 142,
    description: 'Color, type, spacing, and reusable pieces for one coherent product.', color: 'violet',
  },
  {
    id: 'prototype', title: 'Workspace overview', kind: 'prototype', x: 398, y: 290, width: 269, height: 182,
    description: 'A first pass at the shared canvas and project home.', color: 'blue',
  },
  {
    id: 'decision', title: 'Open questions', kind: 'board', x: 725, y: 270, width: 169, height: 117,
    description: 'A few things to resolve before hand-off.', color: 'mint',
  },
]

export const initialDocumentBlocks: DocumentBlock[] = [
  { id: 'doc-title', type: 'title', text: 'A shared space to make good work' },
  { id: 'doc-intro', type: 'paragraph', text: 'SyncCampus brings the early, messy, important parts of a project together. A flexible canvas for exploring ideas, with a living document alongside it.' },
  { id: 'doc-heading', type: 'heading', text: 'What we are making' },
  { id: 'doc-body', type: 'paragraph', text: 'A quiet studio for teams to think out loud. It should feel immediate enough for a sketch, but structured enough to carry a decision all the way through.' },
  { id: 'doc-callout', type: 'callout', text: 'Make the next good idea easy to share.' },
  { id: 'doc-list', type: 'checklist', text: 'Keep the canvas open and flexible\nMake context visible beside the work\nLet every collaborator leave a clear trace' },
]



export const initialConnections = [
  { id: 'brief-insight', from: 'brief', to: 'insight' },
  { id: 'insight-system', from: 'insight', to: 'system' },
  { id: 'system-prototype', from: 'system', to: 'prototype' },
  { id: 'prototype-decision', from: 'prototype', to: 'decision' },
]
