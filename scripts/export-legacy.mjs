import { DatabaseSync } from 'node:sqlite'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  console.error('Usage: node scripts/export-legacy.mjs <sqlite-file> <new-json-file>')
  process.exit(1)
}
const db = new DatabaseSync(resolve(input), { readOnly: true })
try {
  const rows = db.prepare('SELECT title, content FROM projects ORDER BY updated_at').all()
  const projects = rows.map(row => ({ ...JSON.parse(String(row.content)), title: String(row.title) }))
  writeFileSync(resolve(output), JSON.stringify({ version: 1, projects }, null, 2), { flag: 'wx' })
  console.log('Exported ' + projects.length + ' projects to ' + resolve(output))
} finally { db.close() }

