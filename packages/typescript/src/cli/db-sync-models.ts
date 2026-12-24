import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { pathToFileURL } from 'node:url'
import path from 'path'

import type {
  AtscriptDoc,
  BuildRepo,
  TAtscriptConfig,
  TAtscriptConfigOutput,
  TDbConfigDeclarative,
  TOutput,
} from '@atscript/core'
import {
  DB_ENTITY_ANNOTATIONS,
  build,
  fileUriToPath,
  isBareId,
  isBareSpecifier,
} from '@atscript/core'

import { tsPlugin } from '../plugin'
import { isAnnotatedType } from '../runtime/annotated-type'
import type { TAtscriptAnnotatedType } from '../runtime/annotated-type'
import type { TDiagnosticsSummary } from './diagnostics'
import { collectDiagnostics } from './diagnostics'

export interface TDbModelFailure {
  /** Generated module path, relative to the temp compile directory. */
  file: string
  error: unknown
}

export interface TDbModelsResult {
  /** Complete inventory — only trustworthy when `failures` and `modelsError` are empty. */
  types: TAtscriptAnnotatedType[]
  /** Generated modules that could not be imported. */
  failures: TDbModelFailure[]
  diagnostics: TDiagnosticsSummary
  /** How many models were contributed by `config.models`. */
  packaged: number
  /**
   * Tables and views declared in the packages the models import, but not part of the inventory:
   * the sync does not manage them, and one it managed before is planned as a drop.
   */
  unmanaged: string[]
  /** Whatever `config.models` threw, if it threw. */
  modelsError?: unknown
}

export interface TLoadDbModelsOptions {
  config: TAtscriptConfig
  /**
   * Base directory for the temp compile output. Must stay inside the project
   * so that bare imports (`@atscript/typescript/utils`, packaged `.as`
   * modules) resolve through the project's `node_modules`.
   */
  cwd?: string
}

/**
 * Compiles the project's `.as` files and loads every `@db.table` / `@db.view`
 * model, plus the models contributed by `config.models`.
 *
 * The result is only a complete inventory when `diagnostics.errors` is 0 and
 * both `failures` and `modelsError` are empty — a caller that plans a sync
 * from a partial inventory would propose dropping the tables it failed to see.
 */
export async function loadDbModels(options: TLoadDbModelsOptions): Promise<TDbModelsResult> {
  const { config, cwd = process.cwd() } = options
  const buildConfig = toBuildConfig(config)
  const builder = await build(buildConfig)
  // `build()` resolves `rootDir` on the config it receives
  const rootDir = buildConfig.rootDir!

  const diagnostics = await collectDiagnostics(builder)
  if (diagnostics.errors > 0) {
    return { types: [], failures: [], diagnostics, packaged: 0, unmanaged: [] }
  }

  const outputs = await builder.generate(buildConfig as TAtscriptConfigOutput)
  const { types, failures, declared } = await inTempDir(cwd, async tmpDir => {
    const modules = toModules(outputs)
    const packaged = await compilePackagedModules(modules, { builder, config: buildConfig, tmpDir })
    return importGeneratedModules(modules, packaged, rootDir, tmpDir)
  })

  const result: TDbModelsResult = { types, failures, diagnostics, packaged: 0, unmanaged: [] }
  if (failures.length > 0) {
    return result
  }

  if (config.models) {
    try {
      const models = flattenModels(await config.models())
      types.push(...models)
      result.packaged = models.length
    } catch (error) {
      result.modelsError = error
    }
  }

  const managed = new Set(types.map(entityName))
  result.unmanaged = [...new Set(declared.map(entityName))].filter(name => !managed.has(name))

  return result
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Collects every `@db.table` / `@db.view` model out of whatever `config.models`
 * returned — an annotated type, an array, a module namespace object, or any
 * nesting of those. Deduplicated by identity.
 */
export function flattenModels(value: unknown): TAtscriptAnnotatedType[] {
  const out: TAtscriptAnnotatedType[] = []
  walkModels(value, out, new Set<unknown>())
  return out
}

// ── internals ──────────────────────────────────────────────────────────

function toBuildConfig(config: TAtscriptConfig): TAtscriptConfig {
  const buildConfig: TAtscriptConfig = { ...config }
  if (typeof config.db === 'object' && 'adapter' in config.db) {
    const dbConfig = config.db as TDbConfigDeclarative
    if (dbConfig.include) {
      buildConfig.include = dbConfig.include
    }
    if (dbConfig.exclude) {
      buildConfig.exclude = dbConfig.exclude
    }
  }
  buildConfig.format = 'js'
  // Relative `.as` imports are emitted as `.as.mjs` so Node can load the
  // compiled models straight from the temp directory; other plugins stay.
  const syncTs = tsPlugin({ moduleExtension: '.as.mjs' })
  const plugins = (config.plugins ?? []).map(p => (p.name === 'typescript' ? syncTs : p))
  if (!plugins.includes(syncTs)) {
    plugins.push(syncTs)
  }
  buildConfig.plugins = plugins
  return buildConfig
}

/** The name of a table or a view (of a view declared without one: its type's). */
function entityName(type: TAtscriptAnnotatedType): string {
  const name = type.metadata.get('db.table') ?? type.metadata.get('db.view')
  return typeof name === 'string' && name ? name : (type.id ?? '?')
}

/** Runs `fn` with a temp directory under `cwd`: bare specifiers resolve through its node_modules. */
async function inTempDir<T>(cwd: string, fn: (tmpDir: string) => Promise<T>): Promise<T> {
  const tmpDir = mkdtempSync(path.join(cwd, '.atscript-db-sync-'))
  const cleanup = () => {
    try {
      rmSync(tmpDir, { recursive: true, force: true })
    } catch {}
  }
  process.on('exit', cleanup)
  try {
    return await fn(tmpDir)
  } finally {
    cleanup()
    process.off('exit', cleanup)
  }
}

interface TModule {
  /** Path of the `.as` file. */
  source: string
  srcDir: string
  fileName: string
  content: string
  /** The imports to point at another module of the temp directory, by specifier as written. */
  links: Map<string, TModule>
}

function toModules(outputs: TOutput[]): TModule[] {
  return outputs
    .filter(o => o.fileName.endsWith('.js'))
    .map(o => {
      const source = fileUriToPath(o.source)
      return {
        source,
        srcDir: path.dirname(source),
        fileName: o.fileName.replace(/\.js$/, '.mjs'),
        content: o.content,
        links: new Map(),
      }
    })
}

/** What a relative `.as` import of this module names (a document may have further `.js` outputs). */
function moduleKey(m: TModule): string {
  return path.join(m.srcDir, m.fileName.replace(/\.mjs$/, ''))
}

/** The module specifier of an import statement of a generated module. */
const IMPORT_FROM = /^(import\b[^"\n]*)"([^"\n]+)"/gm

/**
 * Compiles the `.as` files of packages the modules import, when Node has no JavaScript to load for
 * the import: a package may ship its models as `.as` files only, for the bundler of the app to
 * compile. A package that offers JavaScript is loaded as it is (`config.models` may load the same).
 *
 * Fills `links` of every module; returns the modules added (they are not part of the inventory).
 */
async function compilePackagedModules(
  modules: TModule[],
  { builder, config, tmpDir }: { builder: BuildRepo; config: TAtscriptConfig; tmpDir: string }
): Promise<TModule[]> {
  const byKey = new Map(modules.map(m => [moduleKey(m), m]))
  const resolveLikeNode = await nodeResolver(tmpDir)
  const docs = new Map<string, AtscriptDoc>()
  for (const { source } of modules) {
    const doc = builder.getDoc(pathToFileURL(source).href)
    for (const d of doc ? [doc, ...doc.transitive('dependencies')] : []) {
      docs.set(fileUriToPath(d.id), d)
    }
  }
  // The files reached through a package: a module may import one by its relative path too (a type
  // the package's model takes from another file of the package). Any other file a module imports
  // but `include` leaves out stays missing, and is reported.
  const reached = new Set<string>()
  for (const doc of docs.values()) {
    for (const [placeholder, id] of doc.resolvedImports) {
      const target = isBareId(placeholder) ? doc.dependenciesMap.get(id) : undefined
      for (const d of target ? [target, ...target.transitive('dependencies')] : []) {
        reached.add(fileUriToPath(d.id))
      }
    }
  }

  const packaged: TModule[] = []
  const compile = async (source: string) => {
    const doc = docs.get(source)
    const outputs = doc ? await builder.generate(config as TAtscriptConfigOutput, [doc]) : []
    for (const m of toModules(outputs)) {
      byKey.set(moduleKey(m), m)
      packaged.push(m)
    }
  }

  // (`packaged` grows while it is walked: what a packaged module imports is compiled too)
  for (const list of [modules, packaged]) {
    for (const m of list) {
      for (const [, , specifier] of m.content.matchAll(IMPORT_FROM)) {
        const source = isBareSpecifier(specifier)
          ? packagedSource(specifier, docs.get(m.source), resolveLikeNode)
          : path.resolve(m.srcDir, specifier.replace(/\.mjs$/, ''))
        if (source === undefined) {
          continue
        }
        if (!byKey.has(source) && reached.has(source)) {
          await compile(source)
        }
        const target = byKey.get(source)
        if (target) {
          m.links.set(specifier, target)
        }
      }
    }
  }
  return packaged
}

/** Resolves a bare specifier as an import statement in the temp directory does. */
async function nodeResolver(tmpDir: string): Promise<(specifier: string) => string> {
  const probe = path.join(tmpDir, '.resolve.mjs')
  writeFileSync(probe, 'export const resolve = specifier => import.meta.resolve(specifier)\n')
  const { resolve } = await import(/* @vite-ignore */ pathToFileURL(probe).href)
  return resolve
}

/**
 * The `.as` file a bare specifier of a generated module names, when Node finds no JavaScript for it.
 * The specifier is written in the module's document, or in one it imports (directly or not).
 */
function packagedSource(
  specifier: string,
  doc: AtscriptDoc | undefined,
  resolveLikeNode: (specifier: string) => string
): string | undefined {
  try {
    if (!resolveLikeNode(specifier).endsWith('.as')) {
      return undefined
    }
  } catch {
    // (not exported to Node, or installed for the importing package only)
  }
  for (const d of doc ? [doc, ...doc.transitive('dependencies')] : []) {
    const id = d.resolvedImports.get(`bare:${specifier}`)
    if (id !== undefined) {
      return fileUriToPath(id)
    }
  }
  return undefined
}

interface TGeneratedFile {
  abs: string
  rel: string
}

async function importGeneratedModules(
  modules: TModule[],
  packaged: TModule[],
  rootDir: string,
  tmpDir: string
): Promise<{
  types: TAtscriptAnnotatedType[]
  failures: TDbModelFailure[]
  /** The models the packaged modules declare. */
  declared: TAtscriptAnnotatedType[]
}> {
  const base = commonAncestor([rootDir, ...modules.map(m => m.srcDir)])
  const place = new Map(
    modules.map(m => [m, path.join(path.relative(base, m.srcDir), m.fileName)] as const)
  )
  if (packaged.length > 0) {
    const packagedBase = commonAncestor(packaged.map(m => m.srcDir))
    for (const m of packaged) {
      // (no `node_modules` in the temp directory: Node would look for packages in it)
      const dirs = path.relative(packagedBase, m.srcDir).split(path.sep)
      const dir = dirs.map(d => (d === 'node_modules' ? '_modules' : d)).join(path.sep)
      place.set(m, path.join('.packages', dir, m.fileName))
    }
  }

  const files = new Map<TModule, TGeneratedFile>()
  for (const [m, rel] of place) {
    const abs = path.join(tmpDir, rel)
    mkdirSync(path.dirname(abs), { recursive: true })
    const content = m.content.replace(IMPORT_FROM, (line, head: string, specifier: string) => {
      const target = m.links.get(specifier)
      return target ? `${head}"${pathToFileURL(path.join(tmpDir, place.get(target)!)).href}"` : line
    })
    writeFileSync(abs, content)
    files.set(m, { abs, rel })
  }

  const failures: TDbModelFailure[] = []
  const load = async (list: TModule[]) => {
    const found: TAtscriptAnnotatedType[] = []
    const seen = new Set<unknown>()
    for (const m of list) {
      const { abs, rel } = files.get(m)!
      try {
        const mod: unknown = await import(/* @vite-ignore */ pathToFileURL(abs).href)
        walkModels(mod, found, seen)
      } catch (error) {
        failures.push({ file: rel, error })
      }
    }
    return found
  }
  const types = await load(modules)
  // (a packaged module that cannot be loaded fails the module importing it, reported above)
  return { types, failures, declared: failures.length > 0 ? [] : await load(packaged) }
}

/**
 * Directory the temp layout mirrors: the common ancestor of `rootDir` and
 * every source directory — `rootDir` itself when every source lives under it —
 * so that no `..` segment ever escapes the temp directory.
 */
function commonAncestor(dirs: string[]): string {
  const parts = dirs.map(d => path.resolve(d).split(path.sep))
  const first = parts[0]
  let i = 0
  while (i < first.length && parts.every(p => p[i] === first[i])) {
    i++
  }
  return first.slice(0, i).join(path.sep) || path.sep
}

/**
 * Runtime side of `DB_ENTITY_ANNOTATIONS` — the same rule as `DbSpace.get()`
 * in `@atscript/db`: a type carrying only `@db.view.for` is a managed view, so
 * it belongs in the inventory too (leaving it out would plan the view as a drop).
 *
 * Lives here rather than in `@atscript/typescript/utils`: `utils` is the
 * runtime entry every generated `.as.js` module imports (browsers included)
 * and carries no `@atscript/core` import, which is externalized in the build.
 */
export function isDbEntityType(value: unknown): value is TAtscriptAnnotatedType {
  if (!isAnnotatedType(value)) {
    return false
  }
  return DB_ENTITY_ANNOTATIONS.some(name => value.metadata?.has(name))
}

/** `seen` deduplicates by identity and guarantees termination on cyclic graphs. */
function walkModels(value: unknown, out: TAtscriptAnnotatedType[], seen: Set<unknown>) {
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) {
    return
  }
  if (seen.has(value)) {
    return
  }
  seen.add(value)
  if (isAnnotatedType(value)) {
    if (isDbEntityType(value)) {
      out.push(value)
    }
    return
  }
  const items = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>)
  for (const item of items) {
    walkModels(item, out, seen)
  }
}
