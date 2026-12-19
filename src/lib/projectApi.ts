import { api } from './http'
import { createTemplate } from '../data/templates'
import type { Project, ProjectSummary, ProjectTemplate } from '../types/project'
import type { WorkspaceSnapshot } from '../types/workspace'

export { ApiError } from './http'
export type AccessMode = 'owner' | 'edit' | 'view'
export type ShareLink = { id: string; mode: 'view' | 'edit'; createdAt: string; expiresAt: string }
let access: { mode: AccessMode; token?: string } = { mode: 'owner' }
export const configureAccess = (mode: AccessMode, token?: string) => { access = { mode, token } }
export const projectApi = {
  async list() { return (await api<{ projects: ProjectSummary[] }>('list')).projects },
  async get(id: string) {
    return (await api<{ project: Project }>('get', access.mode === 'owner' ? { id } : { token: access.token })).project
  },
  async create(title: string, template: ProjectTemplate = 'blank', workspace?: WorkspaceSnapshot) {
    return (await api<{ project: Project }>('create', { workspace: workspace ? { ...workspace, title } : createTemplate(title, template) })).project
  },
  async save(id: string, revision: number, workspace: WorkspaceSnapshot) {
    return (await api<{ project: Project }>('save', { id, revision, workspace, ...(access.mode === 'owner' ? {} : { token: access.token }) })).project
  },
  async remove(id: string) { await api('remove', { id }) },
  async openShare(id: string, password: string) {
    return api<{ token: string; mode: 'view' | 'edit'; project: Project }>('openShare', { id, password })
  },
  async resumeShare(token: string) {
    return api<{ mode: 'view' | 'edit'; project: Project }>('resumeShare', { token })
  },
  async createShare(id: string, mode: 'view' | 'edit', password: string) {
    return (await api<{ share: ShareLink }>('createShare', { id, mode, password })).share
  },
  async listShares(id: string) { return (await api<{ shares: ShareLink[] }>('listShares', { id })).shares },
  async revokeShare(id: string, shareId: string) { await api('revokeShare', { id, shareId }) },
}
