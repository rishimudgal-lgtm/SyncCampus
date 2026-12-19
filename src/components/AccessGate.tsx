import { useEffect, useRef, useState } from 'react'
import { authApi, type Account } from '../lib/http'
import { projectApi } from '../lib/projectApi'
import { stopProjectSync } from '../lib/projectSync'
import type { WorkspaceSnapshot } from '../types/workspace'
import type { ProjectAccess } from '../lib/projectSync'
import App from '../App'
import { SyncCampusLogo } from './SyncCampusLogo'

export function AccessGate() {
  const share = new URL(location.href).searchParams.get('share')
  const previousUser = useRef<string | null>(null)
  const [backup, setBackup] = useState<WorkspaceSnapshot | null>(null)
  const [session, setSession] = useState<Account | null>(null)
  const [recoveryCode, setRecoveryCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [sharedAccess, setSharedAccess] = useState<ProjectAccess | null>(null)
  const [page, setPage] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const update = async () => {
      try {
        if (share) {
          let saved: string | null = null
          try { saved = sessionStorage.getItem('synccampus.share.' + share) } catch { /* Storage disabled. */ }
          if (saved) {
            try {
              const result = await projectApi.resumeShare(saved)
              if (live) setSharedAccess({ mode: result.mode, token: saved })
            } catch {
              try { sessionStorage.removeItem('synccampus.share.' + share) } catch { /* Storage disabled. */ }
            }
          }
        } else {
          const { user } = await authApi.session()
          if (!live) return
          if (previousUser.current && previousUser.current !== user?.id) {
            const pending = stopProjectSync()
            setBackup(pending)
            setRecoveryCode('')
          }
          previousUser.current = user?.id ?? null
          setSession(user)
        }
      } catch (e) { if (live) setError(e instanceof Error ? e.message : 'Unable to load your session.') }
      finally { if (live) setLoading(false) }
    }
    void update()
    const onFocus = () => { if (!share) void update() }
    window.addEventListener('focus', onFocus)
    return () => { live = false; window.removeEventListener('focus', onFocus) }
  }, [share])
  const submit = async () => {
    setBusy(true); setError('')
    try {
      if (share) {
        const result = await projectApi.openShare(share, password)
        try { sessionStorage.setItem('synccampus.share.' + share, result.token) } catch { /* Storage disabled. */ }
        setSharedAccess({ mode: result.mode, token: result.token })
      } else {
        const result = page === 'signup' ? await authApi.signUp(name, email, password)
          : page === 'reset' ? await authApi.reset(email, password, code.trim().toLowerCase())
          : await authApi.signIn(email, password)
        previousUser.current = result.user.id
        if ('recoveryCode' in result && typeof result.recoveryCode === 'string') setRecoveryCode(result.recoveryCode)
        setSession(result.user)
      }
      setPassword(''); setCode('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to continue.') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="access-screen">Loading workspace…</div>
  if (share && sharedAccess) return <App access={sharedAccess} />
  if (!share && session && !recoveryCode) return <App key={session.id} access={{ mode: 'owner' }} accountName={session.name} />
  if (recoveryCode) return <main className="access-screen"><section className="access-card">
    <SyncCampusLogo size={42} /><span className="eyebrow">ACCOUNT SECURITY</span><h1>Save your recovery code</h1>
    <p>Keep this code somewhere private. It is shown once and is required to reset your password.</p>
    <input readOnly value={recoveryCode} aria-label="Recovery code" onFocus={e => e.currentTarget.select()} />
    <button className="project-primary" onClick={() => setRecoveryCode('')}>I saved my code · Open studio</button>
  </section></main>
  const title = share ? 'Open shared project' : page === 'signup' ? 'Create an account' : page === 'reset' ? 'Reset password' : 'Sign in to SyncCampus'
  return <main className="access-screen"><section className="access-card">
    <SyncCampusLogo size={42} /><span className="eyebrow">SYNC CAMPUS STUDIO</span><h1>{title}</h1>
    <p>{share ? 'Enter the password provided by the project owner.' : page === 'reset' ? 'Enter your saved recovery code and a new password.' : 'Your projects are private to your account unless you share them.'}</p>
    <form onSubmit={e => { e.preventDefault(); void submit() }}>
      {!share && page === 'signup' && <label>Display name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></label>}
      {!share && <label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>}
      {!share && page === 'reset' && <label>Recovery code<input required value={code} onChange={e => setCode(e.target.value)} autoComplete="off" /></label>}
      <label>{page === 'reset' && !share ? 'New password' : 'Password'}<input type="password" required minLength={8} maxLength={128}
        value={password} onChange={e => setPassword(e.target.value)} autoComplete={share ? 'off' : page === 'signin' ? 'current-password' : 'new-password'} /></label>
      {error && <p role="alert" className="access-error">{error}</p>}
      <button className="project-primary" disabled={busy}>{busy ? 'Please wait…' : share ? 'Unlock project' : page === 'signup' ? 'Create account' : page === 'reset' ? 'Reset password' : 'Sign in'}</button>
    </form>
    {backup && !session && <button className="project-action" onClick={() => {
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, workspace: backup }, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a'); a.href = url; a.download = 'synccampus-recovered.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }}>Download unsaved edits</button>}
    {!share && <div className="access-links">
      <button onClick={() => { setPage(page === 'signup' ? 'signin' : 'signup'); setError('') }}>{page === 'signup' ? 'Back to sign in' : 'Create account'}</button>
      <button onClick={() => { setPage(page === 'reset' ? 'signin' : 'reset'); setError('') }}>{page === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button></div>}
    {share && <a href={location.pathname}>Go to account sign in</a>}
  </section></main>
}
