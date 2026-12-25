import { existsSync, writeFileSync } from 'fs'
// oxlint-disable max-params
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import path from 'path'

import type { TAtscriptConfig, TDbConfigDeclarative } from '@atscript/core'
import type { DbSpace } from '@atscript/db'
import type { SchemaSync } from '@atscript/db/sync'
import { Cli, CliOption, CliExample } from '@moostjs/event-cli'
import type { TConsoleBase } from 'moost'
import { Controller, Description, InjectMoostLogger, Optional } from 'moost'

import type { TAtscriptAnnotatedType } from '../runtime/annotated-type'
import { getConfig } from './config'
import { errorMessage, loadDbModels } from './db-sync-models'
import { DbSyncPrinter, failedMessage, planFlags, resultFlags } from './db-sync-printer'

interface TDbSyncFlags {
  yes?: boolean
  force?: boolean
  safe?: boolean
  dryRun?: boolean
  check?: boolean
  format?: string
  out?: string
}

@Controller()
export class DbSyncController {
  private readonly printer: DbSyncPrinter

  /** Muted when structured --format output goes to stdout, to keep it parseable. */
  private quiet = false

  constructor(@InjectMoostLogger('asc') private readonly logger: TConsoleBase) {
    this.printer = new DbSyncPrinter()
  }

  private info(message: string) {
    if (!this.quiet) {
      this.logger.log(message)
    }
  }

  /** Prints each line in red and exits 1. */
  private fail(...lines: string[]): never {
    for (const line of lines) {
      this.logger.error(`${__DYE_RED__}${line}${__DYE_COLOR_OFF__}`)
    }
    process.exit(1)
  }

  @Cli('db sync')
  @Description('Synchronize database schema with .as type definitions')
  @CliExample('', 'Interactive sync — shows plan, prompts, then applies')
  @CliExample('--dry-run', 'Show what would change without applying')
  @CliExample('--yes', 'Skip confirmation prompt (CI mode)')
  @CliExample('--force', 'Re-sync even if schema hash matches')
  @CliExample('--safe', 'Skip destructive operations (column/table drops)')
  @CliExample('--check', 'Exit 1 when changes are needed, 2 when destructive (CI gate)')
  @CliExample('--format json', 'Emit the plan as JSON to stdout, do not apply')
  @CliExample('--format markdown --out plan.md', 'Write the plan as Markdown to a file')
  async dbSync(
    @CliOption('c', 'config')
    @Optional()
    @Description('Path to config file')
    configFile?: string,

    @CliOption('dry-run')
    @Optional()
    @Description('Show plan only, do not apply changes')
    dryRun?: boolean,

    @CliOption('yes')
    @Optional()
    @Description('Skip confirmation prompt (CI mode)')
    yes?: boolean,

    @CliOption('force')
    @Optional()
    @Description('Ignore schema hash, re-sync even if up-to-date')
    force?: boolean,

    @CliOption('safe')
    @Optional()
    @Description('Skip destructive operations (column/table drops)')
    safe?: boolean,

    @CliOption('check')
    @Optional()
    @Description(
      'Plan only; exit 1 when changes are needed, 2 when destructive changes are present'
    )
    check?: boolean,

    @CliOption('f', 'format')
    @Optional()
    @Description('Emit the plan as "json" or "markdown" instead of applying (plan-only mode)')
    format?: string,

    @CliOption('out')
    @Optional()
    @Description('Write --format output to a file instead of stdout')
    out?: string
  ) {
    if (format && format !== 'json' && format !== 'markdown') {
      this.fail(`Unknown --format "${format}". Use "json" or "markdown".`)
    }
    if (out && !format) {
      this.fail('--out needs --format json or --format markdown. Nothing was applied.')
    }
    // Structured output on stdout must stay parseable — mute decorative logs
    this.quiet = Boolean(format) && !out
    this.printer.muted = this.quiet

    const cfgLogger = this.quiet
      ? (Object.create(this.logger, { log: { value: () => {} } }) as TConsoleBase)
      : this.logger
    const config = await getConfig(configFile, cfgLogger)

    if (!config.db) {
      this.fail('No "db" field in atscript config. Add a db configuration to use schema sync.')
    }

    // The inventory must be complete before anything touches the database —
    // planning from a partial one would propose dropping the tables we missed.
    const dbTypes = await this.loadTypes(config)

    if (dbTypes.length === 0) {
      this.fail(
        'No types with @db.table, @db.view or @db.view.for found. Nothing was synced.',
        'Check rootDir, include and exclude in the atscript config.'
      )
    }

    this.printer.typeCount(dbTypes.length)
    this.printer.banner()

    const dbSpace = await this.resolveDbSpace(config.db)

    try {
      await this.planAndApply(dbSpace, dbTypes, { yes, force, safe, dryRun, check, format, out })
    } finally {
      await this.release(dbSpace, typeof config.db === 'function')
    }
  }

  // ── Private helpers ────────────────────────────────────────────────

  private async planAndApply(
    dbSpace: DbSpace,
    dbTypes: TAtscriptAnnotatedType[],
    { yes, force, safe, dryRun, check, format, out }: TDbSyncFlags
  ) {
    const { SchemaSync } = (await this.importFromCwd(
      '@atscript/db/sync',
      true
    )) as typeof import('@atscript/db/sync')
    const sync = new SchemaSync(dbSpace)
    const plan = await sync.plan(dbTypes, { force, safe })

    const { destructive: hasDestructive, hasChanges, hasErrors, refused } = planFlags(plan)

    if (format) {
      const doc =
        format === 'json' ? this.printer.renderJson(plan) : this.printer.renderMarkdown(plan)
      if (out) {
        writeFileSync(out, doc)
        this.info(`Plan written to ${out}`)
      } else {
        process.stdout.write(doc)
      }
    }

    if (plan.status === 'up-to-date') {
      this.printer.planUpToDate(plan)
    } else {
      this.printer.plan(plan)
      if (hasErrors) {
        this.fail(
          refused
            ? 'Schema sync would be refused — nothing would be applied. Fix the issues above.'
            : 'Schema has errors. Fix the issues above before syncing.'
        )
      }
    }

    // --check / --format are plan-only modes: gate here and return, never apply
    if (check || format) {
      if (check && hasChanges) {
        this.logger.error(
          hasDestructive
            ? `Schema changes needed (includes destructive operations).`
            : `Schema changes needed.`
        )
        process.exit(hasDestructive ? 2 : 1)
      }
      return
    }

    if (plan.status === 'up-to-date') {
      return
    }

    if (!hasChanges) {
      if (!dryRun) {
        await this.runSync(sync, dbTypes, safe)
      }
      return
    }

    if (dryRun) {
      this.logger.log(`Dry run — no changes applied.`)
      return
    }

    if (hasDestructive) {
      if (!yes) {
        const confirmed = await this.confirm(
          'Apply these changes? (includes destructive operations)'
        )
        if (!confirmed) {
          this.logger.log('Aborted.')
          return
        }
      }
    } else {
      this.logger.log(`No destructive changes, proceeding to sync...`)
    }

    this.printer.result(await this.runSync(sync, dbTypes, safe))
  }

  /**
   * Closes the connections of the space, which would keep the process running. A `db` callback may
   * have opened its own client, which the space does not know of: the process ends once its output
   * is written.
   */
  private async release(dbSpace: DbSpace, fromCallback: boolean) {
    try {
      await dbSpace.close()
    } catch (error) {
      this.logger.warn(`Could not close the database: ${errorMessage(error)}`)
    }
    if (fromCallback) {
      process.stdout.write('', () => process.exit())
    }
  }

  /**
   * Applies the sync and returns a successful result. A refused run (`status: 'refused'`)
   * issued no DDL and left tracking untouched — its refusal entries are printed and the
   * command exits 1. An applied run that left entries with errors (`status: 'failed'` since
   * @atscript/db 0.1.170; earlier versions report `'synced'`, hence the entry check) is
   * printed and the command exits 1.
   */
  private async runSync(sync: SchemaSync, dbTypes: TAtscriptAnnotatedType[], safe?: boolean) {
    const result = await sync.run(dbTypes, { force: true, safe })
    if (result.status === 'refused') {
      this.printer.refused(result)
      this.fail('Schema sync refused — nothing was applied. Fix the issues above and re-run.')
    }
    if (resultFlags(result).errored > 0) {
      this.printer.result(result)
      this.fail(failedMessage(result, true))
    }
    return result
  }

  /**
   * Loads the full model inventory or aborts. Diagnostics run first, every
   * generated module is imported individually, and any failure exits 1 before
   * a plan is computed.
   */
  private async loadTypes(config: TAtscriptConfig): Promise<TAtscriptAnnotatedType[]> {
    this.info(`Compiling .as files...`)
    const result = await loadDbModels({ config })

    if (result.diagnostics.errors > 0) {
      // rendered diagnostics carry their own colours
      for (const message of result.diagnostics.messages) {
        this.logger.error(message)
      }
      this.fail('Fix the errors above before syncing.')
    }
    // warnings only — keep them off stdout so --format output stays parseable
    for (const message of result.diagnostics.messages) {
      this.info(message)
    }

    if (result.failures.length > 0) {
      this.fail(
        ...result.failures.map(f => `✖ ${f.file}: ${errorMessage(f.error)}`),
        `Could not load ${result.failures.length} compiled model module(s); aborting before planning — ` +
          `a partial inventory would propose dropping tables.`
      )
    }

    if (result.modelsError) {
      this.fail(`config.models failed: ${errorMessage(result.modelsError)}`)
    }

    if (result.packaged > 0) {
      this.info(`Loaded ${result.packaged} packaged model(s) from config.models`)
    }

    if (result.unmanaged.length > 0) {
      this.info(
        `Not managed by this sync, declared in a package: ${result.unmanaged.join(', ')} ` +
          `(re-export a model from an .as file of the project to include it)`
      )
    }

    return result.types
  }

  private async resolveDbSpace(dbConfig: NonNullable<TAtscriptConfig['db']>): Promise<any> {
    if (typeof dbConfig === 'function') {
      this.info(`Resolving database space from callback...`)
      return await dbConfig()
    }

    const { adapter, connection, options } = dbConfig as TDbConfigDeclarative
    this.info(`Using adapter: ${__DYE_CYAN__}${adapter}${__DYE_COLOR_OFF__}`)

    let mod: any
    try {
      mod = await this.importFromCwd(adapter)
    } catch {
      this.fail(`Could not import adapter package "${adapter}". Is it installed?`)
    }

    if (typeof mod.createAdapter !== 'function') {
      this.fail(`Adapter package "${adapter}" does not export a createAdapter function.`)
    }

    const resolvedConnection = typeof connection === 'function' ? await connection() : connection
    return mod.createAdapter(resolvedConnection, options)
  }

  private async importFromCwd(specifier: string, preferEsm = false): Promise<any> {
    const require = createRequire(path.join(process.cwd(), '__synthetic.cjs'))
    let resolved = require.resolve(specifier)
    if (preferEsm) {
      const mjsPath = resolved.replace(/\.cjs$/, '.mjs')
      if (existsSync(mjsPath)) {
        resolved = mjsPath
      }
    }
    return import(/* @vite-ignore */ pathToFileURL(resolved).href)
  }

  /** Asks `message`; exits 1 when stdin closes without an answer (CI). */
  private async confirm(message: string): Promise<boolean> {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await new Promise<string | undefined>(resolve => {
      rl.once('close', () => resolve(undefined))
      rl.question(`${message} [y/N] `, resolve)
    })
    rl.close()
    if (answer === undefined) {
      process.stdout.write('\n')
      this.fail('No answer on stdin — nothing was applied. Use --yes to apply without the prompt.')
    }
    return answer.trim().toLowerCase() === 'y'
  }
}
