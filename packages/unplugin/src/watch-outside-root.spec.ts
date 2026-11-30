import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { unplugin, unpluginFactory } from './index'

// A real Vite dev server, with its file watcher, whose root is a subfolder of the project
// (`app/`) while the `.as` files live outside it (`src/`): Vite watches its root, and outside
// it only the files it reads itself or a plugin adds — every `.as` module the plugin loads is
// watched, not only those another `.as` module imports.

/** Vite as vitest resolves it (not a dependency of this package). */
const viteEntry = createRequire(
  createRequire(import.meta.url).resolve('vitest/package.json')
).resolve('vite')
const UTILS = path.resolve(__dirname, '../../typescript/src/utils.ts')

const MODEL = "export interface Thing {\n  @meta.label 'Title'\n  name: string\n}\n"
const hints = (text: string) =>
  `import { Thing } from './model'\n\nannotate Thing {\n  @meta.description '${text}'\n  name\n}\n`
const other = (text: string) =>
  `export interface Other {\n  @meta.description '${text}'\n  name: string\n}\n`

const dirs: string[] = []
const closers: Array<() => Promise<unknown>> = []

afterEach(async () => {
  for (const close of closers.splice(0)) {
    await close()
  }
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Git-ignored scratch space, shared with the other dev-server specs. */
const TMP = path.resolve(__dirname, '../.tmp-tests')

/**
 * A project whose Vite root is `app/`, its config and `.as` files outside it. With `boot`, an
 * earlier plugin's `configureServer` loads that module (in `src/`) first, in the SSR environment,
 * which then serves the modules.
 */
async function serve(boot?: string) {
  const vite = (await import(viteEntry)) as typeof import('vite')
  mkdirSync(TMP, { recursive: true })
  const dir = mkdtempSync(path.join(TMP, 'vite-root-'))
  dirs.push(dir)
  mkdirSync(path.join(dir, 'app'))
  mkdirSync(path.join(dir, 'src'))
  writeFileSync(path.join(dir, 'atscript.config.mjs'), 'export default {}\n')
  writeFileSync(path.join(dir, 'src/model.as'), MODEL)
  writeFileSync(path.join(dir, 'src/hints.as'), hints('first'))
  writeFileSync(path.join(dir, 'src/other.as'), other('first'))
  const url = (name: string) => `/@fs${path.join(dir, 'src', name)}`
  const server = await vite.createServer({
    root: path.join(dir, 'app'),
    configFile: false,
    logLevel: 'silent',
    appType: 'custom',
    resolve: { alias: { '@atscript/typescript/utils': UTILS } },
    server: { middlewareMode: true, ws: false },
    plugins: [
      boot && {
        name: 'boot',
        async configureServer(server: {
          environments: { ssr: { transformRequest: (url: string) => Promise<unknown> } }
        }) {
          await server.environments.ssr.transformRequest(url(boot))
        },
      },
      unplugin.vite() as never,
    ],
  })
  closers.push(() => server.close())
  /** The `@meta.description` the served module of `name` (in `src/`) writes. */
  const description = async (name: string) => {
    // (looked up per call: `server.restart()` replaces the environments)
    const result = await server.environments[boot ? 'ssr' : 'client'].transformRequest(url(name))
    return /"meta\.description",\s*"(\w+)"/.exec(result?.code ?? '')?.[1]
  }
  return { dir, description, server }
}

describe('a Vite root in a subfolder, the .as files outside it', () => {
  for (const [label, name, content, boot] of [
    ['an annotate-only file', 'hints.as', hints, false],
    ['a file no .as file imports', 'other.as', other, false],
    // WHY: Vite calls the plugins' `configureServer` hooks one after the other; the modules a
    // hook called before this plugin's loads (a backend dev server's app, booted in it) were
    // never watched, so their edits were ignored until the server restarted.
    [
      'an annotate-only file loaded before the plugin configured the server',
      'hints.as',
      hints,
      true,
    ],
  ] as const) {
    it(`serves ${label} again once it is edited`, { timeout: 30_000 }, async () => {
      const { dir, description } = await serve(boot ? name : undefined)
      expect(await description(name)).toBe('first')

      // (written again until the edit is served: the watcher may still be setting up the watch
      // of the file when it is first written)
      await vi.waitFor(
        async () => {
          writeFileSync(path.join(dir, 'src', name), content('second'))
          expect(await description(name)).toBe('second')
        },
        { timeout: 5_000, interval: 100 }
      )
    })
  }
})

describe('the watcher of a closed dev server', () => {
  // WHY: chokidar in Vite 5–7 reopens a closed watcher on `add`, which keeps the
  // process alive after `server.close()` (a build reusing the plugin, a request
  // still in flight on close).
  it('is not reopened by a later load', async () => {
    mkdirSync(TMP, { recursive: true })
    const dir = mkdtempSync(path.join(TMP, 'closed-watcher-'))
    dirs.push(dir)
    mkdirSync(path.join(dir, 'app'))
    mkdirSync(path.join(dir, 'src'))
    writeFileSync(path.join(dir, 'atscript.config.mjs'), 'export default {}\n')
    writeFileSync(path.join(dir, 'src/other.as'), other('first'))
    const add = vi.fn()
    const watcher = { add, closed: false }
    const plugin = unpluginFactory({ root: dir }, { framework: 'vite' } as never) as any
    plugin.vite.configResolved({ root: dir })
    plugin.vite.configureServer({
      config: { root: path.join(dir, 'app') },
      watcher,
      moduleGraph: { getModulesByFile: () => undefined, invalidateModule: () => {} },
    })
    const load = () => plugin.load.call({ addWatchFile: () => {} }, path.join(dir, 'src/other.as'))
    await load()
    expect(add).toHaveBeenCalledWith(path.join(dir, 'src/other.as'))
    add.mockClear()
    watcher.closed = true
    await load()
    expect(add).not.toHaveBeenCalled()
  })
})

describe('a server restarted with the same plugin instance', () => {
  // WHY: `server.restart()` with inline plugins reuses this plugin and runs the new server's
  // hooks before the old one closes — a file loaded at boot must reach the new watcher.
  it('keeps watching an annotate-only file loaded at boot', { timeout: 30_000 }, async () => {
    const { dir, description, server } = await serve('hints.as')
    expect(await description('hints.as')).toBe('first')
    await server.restart()
    expect(await description('hints.as')).toBe('first')
    await vi.waitFor(
      async () => {
        writeFileSync(path.join(dir, 'src', 'hints.as'), hints('second'))
        expect(await description('hints.as')).toBe('second')
      },
      { timeout: 5_000, interval: 100 }
    )
  })
})
