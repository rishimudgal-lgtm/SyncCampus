import { MongoClient, type Db } from 'mongodb'
import type { WorkspaceSnapshot } from '../src/types/workspace'

export type User = { id: string; name: string; email: string; passwordHash: string; recoveryHash: string }
export type Session = { tokenHash: string; userId: string; expiresAt: Date }
export type ProjectRecord = { id: string; ownerId: string; workspace: WorkspaceSnapshot; revision: number; createdAt: Date; updatedAt: Date }
export type Share = { id: string; projectId: string; mode: 'view' | 'edit'; passwordHash: string; createdAt: Date; expiresAt: Date }
export type ShareSession = { tokenHash: string; shareId: string; expiresAt: Date }
export interface Repository {
  ping(): Promise<void>
  userById(id: string): Promise<User | null>
  userByEmail(email: string): Promise<User | null>
  addUser(user: User): Promise<boolean>
  changePassword(email: string, recoveryHash: string, passwordHash: string, nextRecoveryHash: string): Promise<User | null>
  addSession(session: Session): Promise<void>
  session(hash: string): Promise<Session | null>
  removeSession(hash: string): Promise<void>
  removeUserSessions(userId: string): Promise<void>
  projects(ownerId: string): Promise<ProjectRecord[]>
  project(id: string, ownerId?: string): Promise<ProjectRecord | null>
  addProject(project: ProjectRecord): Promise<void>
  saveProject(id: string, ownerId: string, revision: number, workspace: WorkspaceSnapshot): Promise<ProjectRecord | null>
  removeProject(id: string, ownerId: string): Promise<boolean>
  addShare(share: Share): Promise<void>
  share(id: string): Promise<Share | null>
  shares(projectId: string): Promise<Share[]>
  removeShare(id: string, projectId: string): Promise<boolean>
  addShareSession(session: ShareSession): Promise<void>
  shareSession(hash: string): Promise<ShareSession | null>
  hitRate(key: string, limit: number, windowMs: number): Promise<boolean>
}
type Rate = { _id: string; count: number; expiresAt: Date }
class MongoRepository implements Repository {
  constructor(private db: Db) {}
  private users() { return this.db.collection<User>('users') }
  private sessions() { return this.db.collection<Session>('sessions') }
  private boards() { return this.db.collection<ProjectRecord>('projects') }
  private links() { return this.db.collection<Share>('shares') }
  private guests() { return this.db.collection<ShareSession>('shareSessions') }
  async initialize() {
    await Promise.all([
      this.users().createIndex({ email: 1 }, { unique: true }),
      this.users().createIndex({ id: 1 }, { unique: true }),
      this.sessions().createIndex({ tokenHash: 1 }, { unique: true }),
      this.sessions().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.boards().createIndex({ id: 1 }, { unique: true }),
      this.boards().createIndex({ ownerId: 1, updatedAt: -1 }),
      this.links().createIndex({ id: 1 }, { unique: true }),
      this.links().createIndex({ projectId: 1 }),
      this.links().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.guests().createIndex({ tokenHash: 1 }, { unique: true }),
      this.guests().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      this.db.collection<Rate>('rateLimits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ])
  }
  async ping() { await this.db.command({ ping: 1 }) }
  userById(id: string) { return this.users().findOne({ id }) }
  userByEmail(email: string) { return this.users().findOne({ email }) }
  async addUser(user: User) {
    try { await this.users().insertOne(user); return true }
    catch (error) { if ((error as { code?: number }).code === 11000) return false; throw error }
  }
  changePassword(email: string, recoveryHash: string, passwordHash: string, nextRecoveryHash: string) {
    return this.users().findOneAndUpdate({ email, recoveryHash }, { $set: { passwordHash, recoveryHash: nextRecoveryHash } }, { returnDocument: 'after' })
  }
  async addSession(session: Session) { await this.sessions().insertOne(session) }
  session(tokenHash: string) { return this.sessions().findOne({ tokenHash, expiresAt: { $gt: new Date() } }) }
  async removeSession(tokenHash: string) { await this.sessions().deleteOne({ tokenHash }) }
  async removeUserSessions(userId: string) { await this.sessions().deleteMany({ userId }) }
  projects(ownerId: string) { return this.boards().find({ ownerId }).sort({ updatedAt: -1 }).limit(1000).toArray() }
  project(id: string, ownerId?: string) { return this.boards().findOne({ id, ...(ownerId ? { ownerId } : {}) }) }
  async addProject(project: ProjectRecord) { await this.boards().insertOne(project) }
  saveProject(id: string, ownerId: string, revision: number, workspace: WorkspaceSnapshot) {
    return this.boards().findOneAndUpdate({ id, ownerId, revision }, {
      $set: { workspace, updatedAt: new Date() }, $inc: { revision: 1 },
    }, { returnDocument: 'after' })
  }
  async removeProject(id: string, ownerId: string) {
    const result = await this.boards().deleteOne({ id, ownerId })
    if (!result.deletedCount) return false
    const links = await this.shares(id)
    await this.links().deleteMany({ projectId: id })
    if (links.length) await this.guests().deleteMany({ shareId: { $in: links.map(s => s.id) } })
    return true
  }
  async addShare(share: Share) { await this.links().insertOne(share) }
  share(id: string) { return this.links().findOne({ id, expiresAt: { $gt: new Date() } }) }
  shares(projectId: string) { return this.links().find({ projectId }).sort({ createdAt: -1 }).toArray() }
  async removeShare(id: string, projectId: string) {
    const result = await this.links().deleteOne({ id, projectId })
    if (result.deletedCount) await this.guests().deleteMany({ shareId: id })
    return !!result.deletedCount
  }
  async addShareSession(session: ShareSession) { await this.guests().insertOne(session) }
  shareSession(tokenHash: string) { return this.guests().findOne({ tokenHash, expiresAt: { $gt: new Date() } }) }
  async hitRate(key: string, limit: number, windowMs: number) {
    const bucket = Math.floor(Date.now() / windowMs)
    const result = await this.db.collection<Rate>('rateLimits').findOneAndUpdate(
      { _id: key + ':' + bucket }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * windowMs) } },
      { upsert: true, returnDocument: 'after' },
    )
    return !!result && result.count <= limit
  }
}
let connection: Promise<Repository> | undefined
export function database(): Promise<Repository> {
  if (!connection) {
    connection = (async () => {
      const uri = process.env.MONGODB_URI
      if (!uri) throw new Error('MongoDB is not configured')
      const client = new MongoClient(uri, { maxPoolSize: 10, minPoolSize: 0, serverSelectionTimeoutMS: 8000 })
      try {
        await client.connect()
        const repo = new MongoRepository(client.db(process.env.MONGODB_DB || 'sync_campus'))
        await repo.initialize()
        return repo
      } catch (error) { await client.close().catch(() => {}); throw error }
    })().catch(error => { connection = undefined; throw error })
  }
  return connection
}
