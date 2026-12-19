import { describe, expect, it } from 'vitest'
import { createTemplate, templateOptions } from '../src/data/templates'
import { fromMarkdown, toMarkdown } from '../src/lib/markdown'
import { canvasSvg } from '../src/lib/canvasExport'
import { validWorkspace } from '../server/validation'
import type { DocumentBlock } from '../src/types/workspace'

describe('studio documents and templates', () => {
  it('creates valid independent workspaces for every template', () => {
    for (const option of templateOptions) {
      const first = createTemplate('Project', option.id)
      const second = createTemplate('Project', option.id)
      expect(validWorkspace(first), option.id).toBe(true)
      expect(first).not.toBe(second)
      expect(first.documentBlocks.length).toBeGreaterThan(0)
    }
  })
  it('round-trips headings, notes, code and tables', () => {
    const md = '# Title\n\n## Context\n\n> Note\n\n- [ ] Task\n\n```\nconst x = 1\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |'
    const blocks = fromMarkdown(md)
    expect(blocks.map(b => b.type)).toEqual(['title', 'heading', 'callout', 'checklist', 'code', 'table'])
    expect(fromMarkdown(toMarkdown(blocks), blocks)).toEqual(blocks)
  })
  it('preserves live canvas references while editing Markdown', () => {
    const blocks: DocumentBlock[] = [{ id: 'ref', type: 'canvas', text: 'Diagram', canvasItemId: 'node' }]
    expect(fromMarkdown(toMarkdown(blocks, true), blocks)).toEqual(blocks)
  })
  it('escapes canvas labels in SVG exports', () => {
    const workspace = createTemplate('Project', 'architecture')
    workspace.canvasItems[0].title = '<script>&'
    const svg = canvasSvg(workspace.canvasItems, workspace.connections, 'light')
    expect(svg).toContain('&lt;script&gt;&amp;')
    expect(svg).not.toContain('<script>')
  })
})
