import { mkdir, readFile, rename, rm, writeFile } from 'fs/promises'
import path from 'path'

import { glob } from 'glob' // or any other glob library

import type { TAtscriptConfigInput, TAtscriptConfigOutput } from './config'
import type { AtscriptDoc } from './document'
import type { TMessages } from './parser/types'
import { pathToFileUri } from './parser/utils'
import type { TOutputWithSource } from './plugin'
import { AtscriptRepo } from './repo'

export interface TOutput extends TOutputWithSource {
  target: string
}

/** Upper bound on concurrent file operations — macOS defaults `ulimit -n` to 256. */
const WRITE_CONCURRENCY = 32

export async function build(config: Partial<TAtscriptConfigInput>) {
  // (a config loaded from a file has an absolute `rootDir`, see `loadConfig`; a relative one is
  // relative to the working directory only in a config without a file)
  const rootDir = config.rootDir
    ? path.isAbsolute(config.rootDir)
      ? config.rootDir
      : path.join(process.cwd(), config.rootDir)
    : process.cwd()
  config.rootDir = rootDir

  const repo = new AtscriptRepo(rootDir, config as TAtscriptConfigInput)

  // The plugins' `config` hooks, then their `buildStart` hooks: before any `.as` file is
  // discovered (a plugin may write some).
  const { manager } = await repo.loadPluginManagerFor(pathToFileUri(rootDir))
  await manager.buildStart()

  // Gather a list of .as file entries from either user-provided `entries` or by globbing.
  const entries: string[] = []
  if (config.entries && config.entries.length > 0) {
    for (const entry of config.entries) {
      entries.push(path.join(rootDir, entry))
    }
  } else {
    // If no explicit `entries` provided, we look for .as files
    // - default to include all **/*.as if `include` is empty
    // - exclude every node_modules folder by default or use user-provided excludes
    const includes = config.include && config.include.length > 0 ? config.include : ['**/*.as']
    const excludes =
      config.exclude && config.exclude.length > 0 ? config.exclude : ['**/node_modules/**']

    const found = await glob(includes, {
      cwd: rootDir,
      absolute: true,
      ignore: excludes,
      nodir: true,
    })

    // (`shop/**` also matches other files: the outputs written beside the `.as` files)
    entries.push(...found.filter(file => file.endsWith('.as')))
  }

  // Open each document
  const documents: Array<AtscriptDoc | undefined> = []
  for (const entry of entries) {
    documents.push(await repo.openDocument(pathToFileUri(entry)))
  }

  const docs = documents.filter(Boolean) as AtscriptDoc[]

  // Load all dependencies upfront so cross-file annotation validation works (each document's
  // imports checked once: the entries share what they checked)
  const checked = new Set<string>()
  for (const doc of docs) {
    await repo.checkImports(doc, checked)
  }

  return new BuildRepo(rootDir, repo, docs)
}

export class BuildRepo {
  constructor(
    private readonly rootDir: string,
    private readonly repo: AtscriptRepo,
    private readonly docs: AtscriptDoc[]
  ) {}

  getDoc(id: string) {
    return this.docs.find(d => d.id === id)
  }

  async diagnostics() {
    const docMessages = new Map<string, TMessages>()
    for (const document of this.docs) {
      docMessages.set(document.id, document.getDiagMessages())
    }
    return docMessages
  }

  /**
   * The outputs of `docs`. A document that does not render (it has errors) fails the call, unless
   * `onError` takes it: then the others are still rendered.
   */
  async generate(
    config: TAtscriptConfigOutput,
    docs = this.docs,
    onError?: (doc: AtscriptDoc, error: Error) => void
  ) {
    const outFiles: TOutput[] = []
    // Collect build outputs from each document
    for (const document of docs) {
      let out: Awaited<ReturnType<AtscriptDoc['render']>>
      try {
        out = await document.render(config.format)
      } catch (error) {
        if (!onError) {
          throw error
        }
        onError(document, error as Error)
      }
      if (out?.length) {
        outFiles.push(...(out as TOutput[]))
      }
    }

    // Fill `target` for each output file
    for (const outFile of outFiles) {
      // (a path: `PluginManager.render` sets it)
      const docPath = outFile.source
      if (config.outDir) {
        const rel = path.relative(this.rootDir, docPath)
        const relDir = path.dirname(rel)
        outFile.target = path.join(this.rootDir, config.outDir, relDir, outFile.fileName)
      } else {
        outFile.target = path.join(path.dirname(docPath), outFile.fileName)
      }
    }

    if (this.repo.sharedConfig && this.docs === docs && this.docs[0]) {
      const { manager } = await this.repo.loadPluginManagerFor(this.docs[0].id)
      await manager.buildEnd(outFiles, config.format, this.repo)
    }

    return outFiles
  }

  /**
   * Renders every document and writes the outputs to disk.
   *
   * Each write is awaited and atomic (temp file + rename), because a consumer
   * watching the output — a dev server, a type checker, another build — must
   * never observe a half-written file, and an un-awaited write can be
   * truncated when the process exits. Outputs whose content did not change
   * are not rewritten, so those watchers see no event for them. `onError`: see {@link generate}.
   */
  async write(
    config: TAtscriptConfigOutput,
    docs = this.docs,
    onError?: (doc: AtscriptDoc, error: Error) => void
  ) {
    const outFiles = await this.generate(config, docs, onError)
    const targeted = outFiles.filter(o => o.target)
    const dirs = new Set(targeted.map(o => path.dirname(o.target)))
    await Promise.all(Array.from(dirs, dir => mkdir(dir, { recursive: true })))
    for (let i = 0; i < targeted.length; i += WRITE_CONCURRENCY) {
      await Promise.all(
        targeted.slice(i, i + WRITE_CONCURRENCY).map(o => writeIfChanged(o.target, o.content))
      )
    }
    return outFiles
  }
}

/**
 * Writes `content` to `target` unless the file already holds exactly that
 * content, so an unchanged output produces no filesystem event.
 */
async function writeIfChanged(target: string, content: string) {
  const existing = await readFile(target, 'utf8').catch(() => undefined)
  if (existing !== content) {
    await writeFileAtomic(target, content)
  }
}

let tmpSeq = 0

/**
 * Writes `content` to a sibling temp file and renames it over `target`, so the
 * target is either the old file or the new one — never a partial write.
 * The temp file is removed if anything goes wrong.
 */
async function writeFileAtomic(target: string, content: string) {
  const tmp = `${target}.${process.pid}.${tmpSeq++}.tmp`
  try {
    await writeFile(tmp, content)
    await rename(tmp, target)
  } catch (error) {
    try {
      await rm(tmp, { force: true })
    } catch {}
    throw error
  }
}
