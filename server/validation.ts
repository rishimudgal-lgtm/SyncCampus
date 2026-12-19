import type { WorkspaceSnapshot } from '../src/types/workspace'

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max: number, min = 0): v is string => typeof v === 'string' && v.length >= min && v.length <= max
const number = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const oneOf = (v: unknown, options: string[]) => typeof v === 'string' && options.includes(v)
const color = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const optional = (v: unknown, check: (x: unknown) => boolean) => v === undefined || check(v)
export function validWorkspace(w: unknown): w is WorkspaceSnapshot {
  if (!object(w) || !str(w.title, 200, 1) || !w.title.trim() || !Array.isArray(w.canvasItems) ||
      !Array.isArray(w.documentBlocks) || !Array.isArray(w.connections) ||
      (w.comments !== undefined && !Array.isArray(w.comments))) return false
  if (Buffer.byteLength(JSON.stringify(w)) > 3_500_000 || w.canvasItems.length > 5000 ||
      w.documentBlocks.length > 5000 || w.connections.length > 10000 || (w.comments?.length ?? 0) > 10000) return false
  const ids = new Set<string>(), canvasIds = new Set<string>()
  const addId = (v: unknown) => {
    if (!str(v, 100, 1) || ids.has(v)) return false
    ids.add(v); return true
  }
  for (const i of w.canvasItems) {
    if (!object(i) || !addId(i.id) || !str(i.title, 500) || !str(i.description, 100000) ||
      !oneOf(i.kind, ['board', 'sticky', 'prototype', 'shape', 'text', 'frame']) ||
      !oneOf(i.color, ['violet', 'blue', 'amber', 'mint', 'neutral']) ||
      !number(i.x, -1000000, 1000000) || !number(i.y, -1000000, 1000000) ||
      !number(i.width, 1, 1000000) || !number(i.height, 1, 1000000) ||
      !optional(i.shape, x => oneOf(x, ['rectangle', 'rounded', 'ellipse', 'diamond', 'hexagon', 'pill'])) ||
      !optional(i.fillColor, color) || !optional(i.strokeColor, color) ||
      !optional(i.strokeWidth, x => number(x, 1, 8)) || !optional(i.opacity, x => number(x, 0, 1)) ||
      !optional(i.lineStyle, x => oneOf(x, ['solid', 'dashed', 'dotted'])) || !optional(i.sourceBlockId, x => str(x, 100, 1))) return false
    canvasIds.add(i.id as string)
  }
  for (const b of w.documentBlocks) {
    if (!object(b) || !addId(b.id) || !str(b.text, 500000) ||
      !oneOf(b.type, ['title', 'paragraph', 'heading', 'callout', 'checklist', 'code', 'table', 'canvas']) ||
      !optional(b.canvasItemId, x => str(x, 100, 1))) return false
  }
  const targets = new Set(ids)
  for (const c of w.connections) {
    if (!object(c) || !addId(c.id) || !canvasIds.has(c.from as string) || !canvasIds.has(c.to as string) ||
      !optional(c.type, x => oneOf(x, ['straight', 'elbow', 'curved'])) || !optional(c.color, color) ||
      !optional(c.width, x => number(x, 1, 8)) || !optional(c.lineStyle, x => oneOf(x, ['solid', 'dashed', 'dotted'])) ||
      !optional(c.arrow, x => typeof x === 'boolean')) return false
  }
  for (const c of (w.comments ?? []) as unknown[]) {
    if (!object(c) || !str(c.id, 100, 1) || !str(c.text, 100000) || !str(c.createdAt, 100, 1) ||
      !targets.has(c.targetId as string)) return false
  }
  return true
}
