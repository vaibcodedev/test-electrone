/**
 * Cloudflare D1 for unit tests: the same SQL on better-sqlite3 in memory, with the Worker's migrations applied.
 * `batch` runs in one transaction like D1's; `writes` counts statements that change rows (the free plan's limit).
 */
import Database from 'better-sqlite3'
import { readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import type { D1Like, D1Statement } from '../../../cloud/src/store'

type Value = string | number | null

class FakeStatement implements D1Statement {
  constructor(
    private readonly d1: FakeD1,
    private readonly sql: string,
    private readonly params: Value[] = []
  ) {}

  bind(...values: Value[]): D1Statement {
    return new FakeStatement(this.d1, this.sql, values)
  }

  /** Runs now, synchronously (for batch). */
  exec(): unknown {
    const stmt = this.d1.db.prepare(this.sql)
    if (stmt.reader) return { results: stmt.all(...this.params) }
    this.d1.writes++
    return stmt.run(...this.params)
  }

  async first<T>(): Promise<T | null> {
    this.d1.queries++
    return (this.d1.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null
  }

  async all<T>(): Promise<{ results: T[] }> {
    this.d1.queries++
    return { results: this.d1.db.prepare(this.sql).all(...this.params) as T[] }
  }

  async run(): Promise<unknown> {
    this.d1.queries++
    return this.exec()
  }
}

export class FakeD1 implements D1Like {
  readonly db = new Database(':memory:')
  queries = 0
  writes = 0

  constructor() {
    const dir = resolve('cloud/migrations')
    for (const f of readdirSync(dir).sort()) this.db.exec(readFileSync(join(dir, f), 'utf8'))
  }

  prepare(sql: string): D1Statement {
    return new FakeStatement(this, sql)
  }

  async batch(statements: D1Statement[]): Promise<unknown[]> {
    this.queries += statements.length
    return this.db.transaction(() => statements.map((s) => (s as FakeStatement).exec()))()
  }

  count(table: 'meta' | 'snapshots' | 'chunks' | 'inbox'): number {
    return (this.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
  }
}
