import { describe, expect, it } from 'vitest'
import { equal, mergeWorkspace } from './mergeWorkspace'
import { initialCanvasItems, initialConnections, initialDocumentBlocks } from '../data/initialWorkspace'

const base = {
  title: 'Studio',
  canvasItems: initialCanvasItems.map(x => ({ ...x })),
  documentBlocks: initialDocumentBlocks.map(x => ({ ...x })),
  connections: initialConnections.map(x => ({ ...x })),
  comments: [],
}
describe('workspace reconciliation', () => {
  it('treats PostgreSQL jsonb key ordering as equivalent', () => {
    expect(equal({ a: 1, b: { x: 2, y: 3 } }, { b: { y: 3, x: 2 }, a: 1 })).toBe(true)
    expect(equal({ a: 1, b: undefined }, { a: 1 })).toBe(true)
  })
  it('retains independent edits to the same object and document', () => {
    const local = { ...base, canvasItems: base.canvasItems.map((x, i) => i ? x : { ...x, x: 99 }) }
    const remote = { ...base, canvasItems: base.canvasItems.map((x, i) => i ? x : { ...x, title: 'Remote title' }),
      documentBlocks: base.documentBlocks.map((x, i) => i ? x : { ...x, text: 'Remote text' }) }
    const merged = mergeWorkspace(base, local, remote)
    expect(merged.canvasItems[0]).toMatchObject({ x: 99, title: 'Remote title' })
    expect(merged.documentBlocks[0].text).toBe('Remote text')
  })
  it('removes dangling connections when an object is deleted', () => {
    const local = { ...base, canvasItems: base.canvasItems.slice(1) }
    const merged = mergeWorkspace(base, local, base)
    expect(merged.canvasItems).toHaveLength(base.canvasItems.length - 1)
    expect(merged.connections.every(x => x.from !== base.canvasItems[0].id && x.to !== base.canvasItems[0].id)).toBe(true)
  })
})

