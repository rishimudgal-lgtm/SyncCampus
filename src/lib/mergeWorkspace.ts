import type { WorkspaceSnapshot } from '../types/workspace'

// PostgreSQL jsonb may reorder object keys on every response.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)]))
  }
  return value
}
export const equal = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

function mergeFields<T extends object>(base: T, local: T, remote: T): T {
  const result = { ...remote }
  for (const key of Object.keys(local) as (keyof T)[]) {
    if (!equal(local[key], base[key])) result[key] = local[key]
  }
  return result
}

function mergeList<T extends { id: string }>(base: T[], local: T[], remote: T[]): T[] {
  const before = new Map(base.map(x => [x.id, x]))
  const mine = new Map(local.map(x => [x.id, x]))
  const theirs = new Map(remote.map(x => [x.id, x]))
  const ids = new Set([...remote.map(x => x.id), ...local.map(x => x.id)])
  const result: T[] = []
  for (const id of ids) {
    const b = before.get(id), l = mine.get(id), r = theirs.get(id)
    if (!b) { if (l || r) result.push(l ?? r!); continue }
    if (!l) continue
    if (!r) { if (!equal(l, b)) result.push(l); continue }
    result.push(mergeFields(b, l, r))
  }
  return result
}

// Independent fields and additions are retained. Concurrent edits to the same field prefer the local edit.
export function mergeWorkspace(base: WorkspaceSnapshot, local: WorkspaceSnapshot, remote: WorkspaceSnapshot): WorkspaceSnapshot {
  const canvasItems = mergeList(base.canvasItems, local.canvasItems, remote.canvasItems)
  const ids = new Set(canvasItems.map(x => x.id))
  const documentBlocks = mergeList(base.documentBlocks, local.documentBlocks, remote.documentBlocks)
  const targets = new Set([...ids, ...documentBlocks.map(x => x.id)])
  return {
    title: local.title === base.title ? remote.title : local.title,
    canvasItems, documentBlocks,
    connections: mergeList(base.connections, local.connections, remote.connections).filter(x => ids.has(x.from) && ids.has(x.to)),
    comments: mergeList(base.comments ?? [], local.comments ?? [], remote.comments ?? []).filter(x => targets.has(x.targetId)),
  }
}

