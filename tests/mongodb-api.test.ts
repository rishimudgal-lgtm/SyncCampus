import { describe, expect, it } from 'vitest'
import { createHandler } from '../server/handler'
import { digest, hashPassword, verifyPassword } from '../server/security'
import type { ProjectRecord, Repository, Session, Share, ShareSession, User } from '../server/repository'
import type { WorkspaceSnapshot } from '../src/types/workspace'

class MemoryRepository implements Repository {
  users = new Map<string, User>()
  sessions = new Map<string, Session>()
  boards = new Map<string, ProjectRecord>()
  links = new Map<string, Share>()
  guests = new Map<string, ShareSession>()
  rates = new Map<string, number>()
  async ping() {}
  async userById(id: string) { return this.users.get(id) ?? null }
  async userByEmail(email: string) { return [...this.users.values()].find(x => x.email === email) ?? null }
  async addUser(user: User) {
    if (await this.userByEmail(user.email)) return false
    this.users.set(user.id, user); return true
  }
  async changePassword(email: string, hash: string, passwordHash: string, recoveryHash: string) {
    const user = await this.userByEmail(email)
    if (!user || user.recoveryHash !== hash) return null
    const next = { ...user, passwordHash, recoveryHash }; this.users.set(user.id, next); return next
  }
  async addSession(s: Session) { this.sessions.set(s.tokenHash, s) }
  async session(hash: string) { const s = this.sessions.get(hash); return s && s.expiresAt > new Date() ? s : null }
  async removeSession(hash: string) { this.sessions.delete(hash) }
  async removeUserSessions(id: string) { for (const [k, v] of this.sessions) if (v.userId === id) this.sessions.delete(k) }
  async projects(id: string) { return [...this.boards.values()].filter(x => x.ownerId === id) }
  async project(id: string, ownerId?: string) {
    const p = this.boards.get(id); return p && (!ownerId || p.ownerId === ownerId) ? p : null
  }
  async addProject(p: ProjectRecord) { this.boards.set(p.id, p) }
  async saveProject(id: string, ownerId: string, revision: number, workspace: WorkspaceSnapshot) {
    const p = await this.project(id, ownerId)
    if (!p || p.revision !== revision) return null
    const next = { ...p, workspace, revision: revision + 1, updatedAt: new Date() }
    this.boards.set(id, next); return next
  }
  async removeProject(id: string, ownerId: string) {
    if (!await this.project(id, ownerId)) return false
    this.boards.delete(id)
    for (const [k, v] of this.links) if (v.projectId === id) this.links.delete(k)
    return true
  }
  async addShare(s: Share) { this.links.set(s.id, s) }
  async share(id: string) { const s = this.links.get(id); return s && s.expiresAt > new Date() ? s : null }
  async shares(id: string) { return [...this.links.values()].filter(x => x.projectId === id) }
  async removeShare(id: string, projectId: string) {
    const s = this.links.get(id); return !!s && s.projectId === projectId && this.links.delete(id)
  }
  async addShareSession(s: ShareSession) { this.guests.set(s.tokenHash, s) }
  async shareSession(hash: string) { const s = this.guests.get(hash); return s && s.expiresAt > new Date() ? s : null }
  async hitRate(key: string, limit: number) {
    const n = (this.rates.get(key) ?? 0) + 1; this.rates.set(key, n); return n <= limit
  }
}
const workspace: WorkspaceSnapshot = { title: 'Architecture', canvasItems: [], documentBlocks: [], connections: [], comments: [] }
function setup() {
  const repo = new MemoryRepository(), handler = createHandler(async () => repo)
  const call = async (action: string, data: Record<string, unknown> = {}, cookie = '', origin = 'http://localhost:5173') => {
    const response = await handler(new Request('http://localhost:5173/api/studio', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify({ action, ...data }),
    }))
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '', body: await response.json() }
  }
  return { repo, call }
}
describe('Mongo API authorization and synchronization', () => {
  it('hashes passwords with unique salts', async () => {
    const a = await hashPassword('long-password'), b = await hashPassword('long-password')
    expect(a).not.toBe(b)
    expect(await verifyPassword('long-password', a)).toBe(true)
    expect(await verifyPassword('wrong-password', a)).toBe(false)
  })
  it('isolates owners, checks revisions and validates workspace data', async () => {
    const { call } = setup()
    const a = await call('signup', { name: 'Alice', email: 'alice@example.com', password: 'password123' })
    const b = await call('signup', { name: 'Bob', email: 'bob@example.com', password: 'password123' })
    expect(a.status).toBe(200); expect(b.status).toBe(200)
    expect(a.cookie).toMatch(/^synccampus_session=/)
    const p = await call('create', { workspace }, a.cookie)
    const id = p.body.project.id
    expect((await call('list', {}, b.cookie)).body.projects).toEqual([])
    expect((await call('get', { id }, b.cookie)).status).toBe(404)
    expect((await call('save', { id, revision: 1, workspace: { ...workspace, title: 'Updated' } }, a.cookie)).body.project.revision).toBe(2)
    const conflict = await call('save', { id, revision: 1, workspace }, a.cookie)
    expect(conflict.status).toBe(409); expect(conflict.body.project.title).toBe('Updated')
    expect((await call('save', { id, revision: 2, workspace: { ...workspace, canvasItems: [{}] } }, a.cookie)).status).toBe(400)
    expect((await call('list', {}, a.cookie, 'https://evil.example')).status).toBe(403)
  })
  it('enforces share passwords, view/edit access and revocation', async () => {
    const { call } = setup()
    const a = await call('signup', { name: 'Alice', email: 'alice@example.com', password: 'password123' })
    const p = await call('create', { workspace }, a.cookie), id = p.body.project.id
    const view = await call('createShare', { id, mode: 'view', password: 'view-password' }, a.cookie)
    const edit = await call('createShare', { id, mode: 'edit', password: 'edit-password' }, a.cookie)
    expect((await call('openShare', { id: view.body.share.id, password: 'wrong' })).status).toBe(403)
    const v = await call('openShare', { id: view.body.share.id, password: 'view-password' })
    const e = await call('openShare', { id: edit.body.share.id, password: 'edit-password' })
    expect((await call('save', { id, token: v.body.token, revision: 1, workspace })).status).toBe(403)
    expect((await call('save', { id, token: e.body.token, revision: 1, workspace })).status).toBe(200)
    expect((await call('revokeShare', { id, shareId: edit.body.share.id }, a.cookie)).status).toBe(200)
    expect((await call('resumeShare', { token: e.body.token })).status).toBe(401)
    expect((await call('remove', { id }, a.cookie)).status).toBe(200)
    expect((await call('resumeShare', { token: v.body.token })).status).toBe(401)
  })
  it('rotates recovery codes and invalidates prior sessions', async () => {
    const { call, repo } = setup()
    const a = await call('signup', { name: 'Alice', email: 'alice@example.com', password: 'password123' })
    expect([...repo.users.values()][0].recoveryHash).toBe(digest(a.body.recoveryCode))
    const reset = await call('reset', { email: 'alice@example.com', password: 'new-password', recoveryCode: a.body.recoveryCode })
    expect(reset.status).toBe(200)
    expect((await call('session', {}, a.cookie)).body.user).toBeNull()
    expect((await call('session', {}, reset.cookie)).body.user.name).toBe('Alice')
    expect((await call('reset', { email: 'alice@example.com', password: 'new-password', recoveryCode: a.body.recoveryCode })).status).toBe(403)
    expect((await call('signin', { email: 'alice@example.com', password: 'password123' })).status).toBe(401)
    expect((await call('signout', {}, reset.cookie)).status).toBe(200)
  })
})
