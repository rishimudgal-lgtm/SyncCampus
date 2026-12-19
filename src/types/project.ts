import type { WorkspaceSnapshot } from './workspace'

export type Project = WorkspaceSnapshot & {
  id: string
  revision: number
  createdAt: string
  updatedAt: string
}
export type ProjectSummary = Pick<Project, 'id' | 'title' | 'revision' | 'createdAt' | 'updatedAt'>
export type ProjectTemplate = 'blank' | 'studio' | 'architecture' | 'kanban' | 'wireframe' | 'mindmap'
export const workspaceOf = (project: WorkspaceSnapshot): WorkspaceSnapshot => ({
  title: project.title,
  canvasItems: project.canvasItems,
  documentBlocks: project.documentBlocks,
  connections: project.connections,
  comments: project.comments ?? [],
})

