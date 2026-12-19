import { randomUUID } from 'node:crypto'
import { database, type ProjectRecord, type Repository, type Share, type User } from './repository.ts'
import { digest, dummyHash, hashPassword, token, verifyPassword } from './security.ts'
import { validWorkspace } from './validation.ts'

const DAY = 86400000
const uuid = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
const secret = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x)
const password = (x: unknown): x is string => typeof x === 'string' && x.length >= 8 && x.length <= 128
const emailOf = (x: unknown) => typeof x === 'string' ? x.trim().toLowerCase() : ''
const validEmail = (x: string) => x.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
const publicUser = (u: User) => ({ id: u.id, name: u.name, email: u.email })
const payload = (p: ProjectRecord) => ({ ...p.workspace, id: p.id, revision: p.revision, createdAt: p.createdAt, updatedAt: p.updatedAt })
const shareInfo = (s: Share) => ({ id: s.id, mode: s.mode, createdAt: s.createdAt, expiresAt: s.expiresAt })
class Failure extends Error {
  constructor(public status: number, message: string, public project?: ReturnType<typeof payload>) { super(message) }
}
const fail = (status: number, message: string): never => { throw new Failure(status, message) }
function reply(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify(data), { status, headers })
}
function cookieName(url: URL) { return url.protocol === 'https:' ? '__Host-synccampus' : 'synccampus_session' }
function cookieValue(request: Request, url: URL) {
  const name = cookieName(url)
  return (request.headers.get('cookie') ?? '').split(';').map(x => x.trim()).find(x => x.startsWith(name + '='))?.slice(name.length + 1) ?? ''
}
function makeCookie(url: URL, value: string, age: number) {
  return cookieName(url) + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (url.protocol === 'https:' ? '; Secure' : '')
}
async function readBody(request: Request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) fail(415, 'JSON required.')
  const size = Number(request.headers.get('content-length') ?? 0)
  if (size > 4_000_000) fail(413, 'Request is too large.')
  const reader = request.body?.getReader()
  if (!reader) return fail(400, 'Request body required.')
  const parts: Uint8Array[] = []
  let bytes = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 4_000_000) { await reader.cancel(); fail(413, 'Request is too large.') }
    parts.push(value)
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(parts).toString('utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fail(400, 'Invalid request.')
    return parsed as Record<string, unknown>
  } catch (e) { if (e instanceof Failure) throw e; return fail(400, 'Invalid JSON.') }
}
async function owner(repo: Repository, request: Request, url: URL) {
  const raw = cookieValue(request, url)
  const session = secret(raw) ? await repo.session(digest(raw)) : null
  if (!session) return fail(401, 'Please sign in again.')
  return session.userId
}
async function ownedProject(repo: Repository, id: unknown, userId: string) {
  if (!uuid(id)) return fail(404, 'Project not found.')
  const p = await repo.project(id, userId)
  if (!p) return fail(404, 'Project not found.')
  return p
}
async function sharedProject(repo: Repository, raw: unknown) {
  if (!secret(raw)) return fail(401, 'Share access expired or was revoked.')
  const session = await repo.shareSession(digest(raw))
  const share = session && await repo.share(session.shareId)
  const project = share && await repo.project(share.projectId)
  if (!share || !project) return fail(401, 'Share access expired or was revoked.')
  return { share, project }
}
async function login(repo: Repository, user: User, url: URL, data: Record<string, unknown> = {}) {
  const raw = token()
  await repo.addSession({ tokenHash: digest(raw), userId: user.id, expiresAt: new Date(Date.now() + 7 * DAY) })
  return reply({ user: publicUser(user), ...data }, 200, makeCookie(url, raw, 7 * DAY / 1000))
}
export function createHandler(getRepository: () => Promise<Repository> = database) {
  return async function handleRequest(request: Request): Promise<Response> {
    try {
      const url = new URL(request.url)
      if (request.method === 'GET') { await (await getRepository()).ping(); return reply({ ok: true }) }
      if (request.method !== 'POST') return reply({ error: 'Method not allowed.' }, 405)
      if (request.headers.get('origin') !== url.origin) return reply({ error: 'Invalid request origin.' }, 403)
      const body = await readBody(request)
      const repo = await getRepository()
      const action = body.action
      const ip = process.env.VERCEL ? (request.headers.get('x-vercel-forwarded-for') ?? 'unknown').split(',')[0].trim() : 'local'
      const rate = async (scope: string, limit: number, ms: number) => {
        if (!await repo.hitRate(digest(scope + ':' + ip), limit, ms)) fail(429, 'Too many attempts. Try again later.')
      }
      if (action === 'session') {
        const raw = cookieValue(request, url)
        const session = secret(raw) ? await repo.session(digest(raw)) : null
        // The account is fetched through the email-independent session lookup below.
        const user = session ? await repo.userById(session.userId) : null
        return reply({ user: user ? publicUser(user) : null })
      }
      if (action === 'signup' || action === 'signin' || action === 'reset') {
        await rate(String(action), action === 'signup' ? 8 : 20, action === 'signup' ? 3600000 : 900000)
        const email = emailOf(body.email)
        if (!validEmail(email) || !password(body.password)) return fail(400, 'Enter a valid email and a password of 8–128 characters.')
        if (action === 'signup') {
          if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) return fail(400, 'Enter a display name of up to 80 characters.')
          const recoveryCode = token()
          const user: User = { id: randomUUID(), name: body.name.trim(), email, passwordHash: await hashPassword(body.password), recoveryHash: digest(recoveryCode) }
          if (!await repo.addUser(user)) return fail(409, 'Unable to create this account. Try signing in.')
          return login(repo, user, url, { recoveryCode })
        }
        if (action === 'reset') {
          if (!secret(body.recoveryCode)) return fail(403, 'Invalid email or recovery code.')
          const next = token()
          const user = await repo.changePassword(email, digest(body.recoveryCode), await hashPassword(body.password), digest(next))
          if (!user) return fail(403, 'Invalid email or recovery code.')
          await repo.removeUserSessions(user.id)
          return login(repo, user, url, { recoveryCode: next })
        }
        const user = await repo.userByEmail(email)
        if (!await verifyPassword(body.password, user?.passwordHash ?? dummyHash) || !user) return fail(401, 'Invalid email or password.')
        return login(repo, user, url)
      }
      if (action === 'signout') {
        const raw = cookieValue(request, url)
        if (secret(raw)) await repo.removeSession(digest(raw))
        return reply({ ok: true }, 200, makeCookie(url, '', 0))
      }
      if (action === 'openShare') {
        await rate('share', 30, 900000)
        if (!uuid(body.id) || typeof body.password !== 'string' || body.password.length > 128) return fail(403, 'Invalid link or password.')
        const share = await repo.share(body.id)
        if (!share || !await verifyPassword(body.password, share.passwordHash)) return fail(403, 'Invalid link or password.')
        const project = await repo.project(share.projectId)
        if (!project) return fail(404, 'Project not found.')
        const raw = token()
        await repo.addShareSession({ tokenHash: digest(raw), shareId: share.id, expiresAt: new Date(Math.min(Date.now() + 12 * 3600000, share.expiresAt.getTime())) })
        return reply({ token: raw, mode: share.mode, project: payload(project) })
      }
      if (action === 'resumeShare') {
        const { share, project } = await sharedProject(repo, body.token)
        return reply({ mode: share.mode, project: payload(project) })
      }
      if (action === 'get' || action === 'save') {
        let project: ProjectRecord
        if (body.token !== undefined) {
          const shared = await sharedProject(repo, body.token)
          if (body.id && body.id !== shared.project.id) return fail(404, 'Project not found.')
          if (action === 'save' && shared.share.mode !== 'edit') return fail(403, 'This link is view only.')
          project = shared.project
        } else project = await ownedProject(repo, body.id, await owner(repo, request, url))
        if (action === 'get') return reply({ project: payload(project) })
        if (!Number.isSafeInteger(body.revision) || (body.revision as number) < 1 || !validWorkspace(body.workspace)) return fail(400, 'Invalid project data.')
        const saved = await repo.saveProject(project.id, project.ownerId, body.revision as number, body.workspace)
        if (saved) return reply({ project: payload(saved) })
        const current = await repo.project(project.id, project.ownerId)
        if (!current) return fail(404, 'Project not found.')
        throw new Failure(409, 'Project changed.', payload(current))
      }
      const userId = await owner(repo, request, url)
      if (action === 'list') {
        const projects = await repo.projects(userId)
        return reply({ projects: projects.map(p => ({ id: p.id, title: p.workspace.title, revision: p.revision, createdAt: p.createdAt, updatedAt: p.updatedAt })) })
      }
      if (action === 'create') {
        if (!validWorkspace(body.workspace)) return fail(400, 'Invalid project data.')
        const now = new Date()
        const project: ProjectRecord = { id: randomUUID(), ownerId: userId, workspace: body.workspace, revision: 1, createdAt: now, updatedAt: now }
        await repo.addProject(project)
        return reply({ project: payload(project) }, 201)
      }
      const project = await ownedProject(repo, body.id, userId)
      if (action === 'remove') { await repo.removeProject(project.id, userId); return reply({ ok: true }) }
      if (action === 'createShare') {
        if ((body.mode !== 'view' && body.mode !== 'edit') || !password(body.password)) return fail(400, 'Choose access and an 8–128 character password.')
        const now = new Date()
        const share: Share = { id: randomUUID(), projectId: project.id, mode: body.mode, passwordHash: await hashPassword(body.password), createdAt: now, expiresAt: new Date(now.getTime() + 30 * DAY) }
        await repo.addShare(share)
        return reply({ share: shareInfo(share) }, 201)
      }
      if (action === 'listShares') return reply({ shares: (await repo.shares(project.id)).map(shareInfo) })
      if (action === 'revokeShare') {
        if (!uuid(body.shareId) || !await repo.removeShare(body.shareId, project.id)) return fail(404, 'Link not found.')
        return reply({ ok: true })
      }
      return reply({ error: 'Unknown action.' }, 400)
    } catch (error) {
      if (error instanceof Failure) return reply({ error: error.message, project: error.project }, error.status)
      // Never return database errors, credentials or stack traces to clients.
      return reply({ error: 'Backend unavailable. Check MongoDB configuration and try again.' }, 503)
    }
  }
}
export const handleRequest = createHandler()
