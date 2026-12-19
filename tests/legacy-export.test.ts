import { describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

describe('legacy export', () => {
  it('exports a read-only SQLite database without overwriting existing files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'synccampus-export-test-'))
    try {
      const input = join(dir, 'legacy.sqlite'), output = join(dir, 'backup.json')
      const db = new DatabaseSync(input)
      db.exec('create table projects (title text, content text, updated_at text)')
      db.prepare('insert into projects values (?,?,?)').run('Old design', JSON.stringify({
        title: 'Old design', canvasItems: [], documentBlocks: [], connections: [],
      }), '2026-01-01')
      db.close()
      const run = () => spawnSync(process.execPath, [resolve('scripts/export-legacy.mjs'), input, output], { encoding: 'utf8' })
      expect(run().status).toBe(0)
      const backup = JSON.parse(readFileSync(output, 'utf8'))
      expect(backup.projects[0].title).toBe('Old design')
      expect(run().status).not.toBe(0)
    } finally {
      if (resolve(dir).startsWith(resolve(tmpdir(), 'synccampus-export-test-'))) rmSync(dir, { recursive: true, force: true })
    }
  })
})

