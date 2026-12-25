import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'

import type { TSyncResult } from '@atscript/db/sync'
import { SyncEntry } from '@atscript/db/sync'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DbSyncPrinter } from './db-sync-printer'
import { DbSyncController } from './db-sync.controller'

function makeResult(status: TSyncResult['status'], entries: SyncEntry[]): TSyncResult {
  return { status, schemaHash: 'abc123', entries }
}

describe('DbSyncController.runSync', () => {
  const errors: string[] = []
  const logger = {
    log: () => {},
    info: () => {},
    warn: () => {},
    error: (m: string) => errors.push(m),
    debug: () => {},
  }

  /** Calls the private helper with a fake SchemaSync whose run() resolves `result`. */
  function runSync(result: TSyncResult) {
    const controller = new DbSyncController(logger as never)
    const sync = { run: vi.fn().mockResolvedValue(result) }
    return (
      controller as unknown as {
        runSync: (s: unknown, t: never[], safe?: boolean) => Promise<TSyncResult>
      }
    ).runSync(sync, [], true)
  }

  afterEach(() => {
    errors.length = 0
    vi.restoreAllMocks()
  })

  it('returns a synced result untouched', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
    const refused = vi.spyOn(DbSyncPrinter.prototype, 'refused').mockImplementation(() => {})
    const printed = vi.spyOn(DbSyncPrinter.prototype, 'result').mockImplementation(() => {})
    const result = makeResult('synced', [new SyncEntry({ name: 'users', status: 'create' })])
    await expect(runSync(result)).resolves.toBe(result)
    expect(exit).not.toHaveBeenCalled()
    expect(refused).not.toHaveBeenCalled()
    expect(printed).not.toHaveBeenCalled()
    expect(errors).toEqual([])
  })

  it('hands a refused run to the printer and exits 1', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit')
    })
    const printed = vi.spyOn(DbSyncPrinter.prototype, 'refused').mockImplementation(() => {})
    const refused = makeResult('refused', [
      new SyncEntry({ name: 'orders', status: 'in-sync' }),
      new SyncEntry({
        name: 'users',
        status: 'error',
        refused: true,
        errors: ['primary key changes on a populated table: (id) → (code)'],
      }),
    ])

    await expect(runSync(refused)).rejects.toThrow('exit')

    expect(printed).toHaveBeenCalledWith(refused)
    expect(exit).toHaveBeenCalledWith(1)
    expect(errors).toEqual([
      'Schema sync refused — nothing was applied. Fix the issues above and re-run.',
    ])
  })

  // @atscript/db < 0.1.170 reports such a run as 'synced'; 0.1.170+ as 'failed'
  it.each(['synced', 'failed'] as const)(
    'prints an applied run (status %s) that left entries with errors and exits 1',
    async status => {
      const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('exit')
      })
      const printed = vi.spyOn(DbSyncPrinter.prototype, 'result').mockImplementation(() => {})
      const failed = makeResult(status, [
        new SyncEntry({ name: 'orders', status: 'create' }),
        new SyncEntry({
          name: 'users',
          status: 'error',
          errors: ['ALTER failed on users: type change rejected'],
        }),
      ])

      await expect(runSync(failed)).rejects.toThrow('exit')

      expect(printed).toHaveBeenCalledWith(failed)
      expect(exit).toHaveBeenCalledWith(1)
      expect(errors).toEqual([
        'Schema sync failed for 1 entry — see above; the schema hash was not stored.',
      ])
    }
  )
})

describe('asc db sync, before anything is planned', () => {
  const errors: string[] = []
  let dir: string

  function sync(...args: Parameters<DbSyncController['dbSync']>) {
    vi.spyOn(process, 'exit').mockImplementation(code => {
      throw new Error(`exit ${code}`)
    })
    const logger = { log: () => {}, warn: () => {}, error: (m: string) => errors.push(m) }
    return new DbSyncController(logger as never).dbSync(...args)
  }

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'asc-db-sync-'))
    writeFileSync(
      path.join(dir, 'atscript.config.mjs'),
      `export default { rootDir: ${JSON.stringify(dir)}, include: ['nowhere/*.as'], db: () => { throw new Error('opened') } }`
    )
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
    errors.length = 0
    vi.restoreAllMocks()
  })

  it.each([false, true])(
    'exits 1 when no model is found, so a wrong `include` does not pass a gate (--check: %s)',
    async check => {
      const config = path.join(dir, 'atscript.config.mjs')
      await expect(sync(config, undefined, undefined, undefined, undefined, check)).rejects.toThrow(
        'exit 1'
      )
      expect(errors.join('\n')).toContain('No types with @db.table')
      expect(errors.join('\n')).toContain('Check rootDir, include and exclude')
    }
  )

  it('refuses --out without --format instead of syncing', async () => {
    const all = [
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ] as const
    await expect(sync(...all, 'plan.md')).rejects.toThrow('exit 1')
    expect(errors.join('\n')).toContain('--out needs --format')
  })
})

describe('DbSyncController.confirm', () => {
  const errors: string[] = []

  /** Calls the private helper with `input` on stdin, then closed. */
  function confirm(input: string) {
    const stdin = new PassThrough()
    vi.spyOn(process, 'stdin', 'get').mockReturnValue(stdin as never)
    vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    const logger = { error: (m: string) => errors.push(m) }
    const controller = new DbSyncController(logger as never)
    const answer = (
      controller as unknown as { confirm: (message: string) => Promise<boolean> }
    ).confirm('Apply?')
    stdin.end(input)
    return answer
  }

  afterEach(() => {
    errors.length = 0
    vi.restoreAllMocks()
  })

  it.each([
    ['y\n', true],
    ['Y\n', true],
    ['n\n', false],
    ['\n', false],
  ])('answer %j: %s', async (input, expected) => {
    await expect(confirm(input)).resolves.toBe(expected)
    expect(errors).toEqual([])
  })

  it('exits 1 when stdin closes without an answer', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit')
    })
    await expect(confirm('')).rejects.toThrow('exit')
    expect(exit).toHaveBeenCalledWith(1)
    expect(errors).toEqual([
      'No answer on stdin — nothing was applied. Use --yes to apply without the prompt.',
    ])
  })
})

describe('DbSyncController.release', () => {
  const warnings: string[] = []

  function release(space: { close: () => Promise<void> }, fromCallback: boolean) {
    const logger = { warn: (m: string) => warnings.push(m) }
    const controller = new DbSyncController(logger as never)
    return (
      controller as unknown as { release: (s: unknown, fromCallback: boolean) => Promise<void> }
    ).release(space, fromCallback)
  }

  afterEach(() => {
    warnings.length = 0
    vi.restoreAllMocks()
  })

  it('closes the space of the configured adapter and lets the process end by itself', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
    const close = vi.fn().mockResolvedValue(undefined)
    await release({ close }, false)
    expect(close).toHaveBeenCalledTimes(1)
    expect(exit).not.toHaveBeenCalled()
  })

  it('ends the process after a db callback, whose client the space may not know of', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
    await release({ close: () => Promise.resolve() }, true)
    await vi.waitFor(() => expect(exit).toHaveBeenCalledTimes(1))
  })

  it('reports a failing close and does not throw', async () => {
    await release({ close: () => Promise.reject(new Error('still busy')) }, false)
    expect(warnings).toEqual(['Could not close the database: still busy'])
  })
})
