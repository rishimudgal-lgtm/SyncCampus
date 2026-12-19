export type Account = { id: string; name: string; email: string }
export class ApiError extends Error {
  constructor(public status: number, message: string, public project?: import('../types/project').Project) { super(message) }
}
export async function api<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/studio', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...data }),
    })
  } catch { throw new ApiError(503, 'Cannot reach the backend. Check your connection.') }
  let result: T & { error?: string; project?: import('../types/project').Project }
  try { result = await response.json() as typeof result }
  catch { throw new ApiError(503, 'The backend is unavailable. Check the server configuration.') }
  if (!response.ok) throw new ApiError(response.status, result.error ?? 'Request failed.', result.project)
  return result
}
export const authApi = {
  session: () => api<{ user: Account | null }>('session'),
  signIn: (email: string, password: string) => api<{ user: Account }>('signin', { email, password }),
  signUp: (name: string, email: string, password: string) => api<{ user: Account; recoveryCode: string }>('signup', { name, email, password }),
  reset: (email: string, password: string, recoveryCode: string) => api<{ user: Account; recoveryCode: string }>('reset', { email, password, recoveryCode }),
  signOut: () => api<{ ok: boolean }>('signout'),
}
