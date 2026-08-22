import 'server-only'
import { promises as fs } from 'fs'
import path from 'path'

/**
 * File-based persistence under <project>/.data.
 * Portable, zero-infrastructure store for ingested documents, chunks,
 * enrichment runs and exports. All JSON writes are atomic (tmp + rename).
 */

export const DATA_ROOT = path.join(process.cwd(), '.data')

export const paths = {
  dataset: path.join(DATA_ROOT, 'dataset.json'),
  documentsDir: path.join(DATA_ROOT, 'documents'),
  runsDir: path.join(DATA_ROOT, 'runs'),
  exportsDir: path.join(DATA_ROOT, 'exports'),
  issues: path.join(DATA_ROOT, 'issues.json'),
  decisions: path.join(DATA_ROOT, 'decisions.json'),
  users: path.join(DATA_ROOT, 'users.json'),
  sessions: path.join(DATA_ROOT, 'sessions.json'),
}

export async function ensureDataDirs(): Promise<void> {
  await Promise.all([
    fs.mkdir(path.join(DATA_ROOT, 'dataset'), { recursive: true }),
    fs.mkdir(paths.documentsDir, { recursive: true }),
    fs.mkdir(paths.runsDir, { recursive: true }),
    fs.mkdir(paths.exportsDir, { recursive: true }),
  ])
}

let writeSeq = 0

export async function writeJson(file: string, data: unknown): Promise<void> {
  await ensureParent(file)
  const tmp = `${file}.${process.pid}.${Date.now()}.${writeSeq++}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data), 'utf8')
  await fs.rename(tmp, file)
}

export async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T
  } catch {
    return null
  }
}

export async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file)
    return true
  } catch {
    return false
  }
}

export async function removeDir(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true })
}

async function ensureParent(file: string): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true })
}
