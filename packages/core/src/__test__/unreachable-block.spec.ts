import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterEach, describe, expect, it } from 'vitest'

import { build } from '../build'
import type { TAtscriptConfig } from '../config'

// The warning of a mutating `annotate` block whose target is used by files that do not import
// the block's file: files of the block's own package can import it; files of another package
// (a dependency, a linked workspace package) cannot — they get advice of their own, and are
// named by package instead of by a relative path. Generated files (the config's `generated`)
// cannot import it either: their uses do not count.

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function makeTree(files: Record<string, string>): string {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'atscript-block-')))
  dirs.push(root)
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
    writeFileSync(path.join(root, name), content)
  }
  return root
}

const pkg = (name: string) => JSON.stringify({ name })
const T = 'export interface T {\n  a: string\n}\n'
const BLOCK = (from: string) =>
  `import { T } from '${from}'\nannotate T {\n  @meta.label 'r'\n  a\n}\n`
const USES = (name: string, from: string) =>
  `import { T } from '${from}'\nexport interface ${name} {\n  t: T\n}\n`

/** The warnings of `file` after building `entries` of `rootDir` (with `config`). */
async function warnings(
  rootDir: string,
  entries: string[],
  file: string,
  config?: TAtscriptConfig
) {
  const repo = await build({ ...config, rootDir, entries })
  const diagnostics = await repo.diagnostics()
  const messages = diagnostics.get(`file://${path.join(rootDir, file)}`) ?? []
  return messages.filter(m => m.severity === 2).map(m => m.message)
}

/** A dependency installed the pnpm way: its files under `.pnpm`, linked from `node_modules`. */
function installLib(root: string, files: Record<string, string>) {
  const real = path.join(root, 'node_modules/.pnpm/lib-a@1.0.0/node_modules/lib-a')
  mkdirSync(real, { recursive: true })
  writeFileSync(path.join(real, 'package.json'), pkg('lib-a'))
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(real, name), content)
  }
  symlinkSync(real, path.join(root, 'node_modules/lib-a'), 'dir')
}

/** The warning for files of the block's own package (`reExport`: the block is exported). */
const LOCAL = (declared: string, users: string, importFrom: string, reExport = false) =>
  `"T" (declared in ${declared}) is used by ${users} without importing this file (directly or not): this annotate applies only in builds including this file — ${reExport ? '' : 'export this annotate (export annotate T) and '}import "T" from this file, or import this file from ${importFrom}`

/** The same warning without the advice to import the type from this file (no file listed can). */
const UNADVISED = (declared: string, users: string, importFrom: string) =>
  `"T" (declared in ${declared}) is used by ${users} without importing this file (directly or not): this annotate applies only in builds including this file — import this file from ${importFrom}`

const OTHER = (declared: string, users: string) =>
  `"T" (declared in ${declared}) is used by files of other packages (${users}), which cannot import this file: their packages' own builds never include this annotate, and at runtime it applies to those files only if this file is loaded before they first use "T" — to change only your own types, annotate a type of your own (interface X extends T, or annotate T as X)`

describe('the warning of a block not reachable from the files using its target', () => {
  it('files of the same package: import the block from them or from the declaring file', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': T,
      'p.as': USES('P', './t'),
      'r.as': BLOCK('./t'),
    })
    expect(await warnings(root, ['p.as', 'r.as'], 'r.as')).toEqual([
      LOCAL('./t.as', './p.as', './t.as or from the files using "T"'),
    ])
  })

  it('files of a dependency: named by package, with advice they can follow', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      'main.as': "import { U } from 'lib-a/u'\nexport interface M {\n  u: U\n}\n",
      'r.as': BLOCK('lib-a/t'),
    })
    installLib(root, { 't.as': T, 'u.as': USES('U', './t') })
    const out = await warnings(root, ['main.as', 'r.as'], 'r.as')
    expect(out).toEqual([OTHER('lib-a/t.as', 'lib-a/u.as')])
    // (never the `.pnpm` chain the file really sits in)
    expect(out[0]).not.toContain('node_modules')
  })

  it('a linked workspace package (not under node_modules) is another package', async () => {
    const root = makeTree({
      'app/package.json': pkg('app'),
      'app/main.as': "import { U } from '../lib/u'\nexport interface M {\n  u: U\n}\n",
      'app/r.as': BLOCK('../lib/t'),
      'lib/package.json': pkg('lib'),
      'lib/t.as': T,
      'lib/u.as': USES('U', './t'),
    })
    expect(await warnings(path.join(root, 'app'), ['main.as', 'r.as'], 'r.as')).toEqual([
      OTHER('lib/t.as', 'lib/u.as'),
    ])
  })

  it("a type of the block's own package used by another package: import from the declaring file", async () => {
    const root = makeTree({
      'lib/package.json': pkg('lib'),
      'lib/t.as': T,
      'lib/r.as': BLOCK('./t'),
      'app/package.json': pkg('app'),
      'app/x.as': USES('X', '../lib/t'),
    })
    expect(await warnings(root, ['lib/r.as', 'app/x.as'], 'lib/r.as')).toEqual([
      LOCAL('./t.as', 'app/x.as', './t.as or from the files using "T"'),
    ])
  })

  it('a block file without a named package.json: files of a named dependency are another package', async () => {
    const root = makeTree({
      'main.as': "import { U } from 'lib-a/u'\nexport interface M {\n  u: U\n}\n",
      'r.as': BLOCK('lib-a/t'),
      'node_modules/lib-a/package.json': pkg('lib-a'),
      'node_modules/lib-a/t.as': T,
      'node_modules/lib-a/u.as': USES('U', './t'),
    })
    expect(await warnings(root, ['main.as', 'r.as'], 'r.as')).toEqual([
      OTHER('lib-a/t.as', 'lib-a/u.as'),
    ])
  })

  it('a nested package.json without a name is not a package of its own', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      'main.as': "import { U } from 'lib-a/sub/u'\nexport interface M {\n  u: U\n}\n",
      'r.as': BLOCK('lib-a/sub/t'),
      'node_modules/lib-a/package.json': pkg('lib-a'),
      'node_modules/lib-a/sub/package.json': JSON.stringify({ type: 'module' }),
      'node_modules/lib-a/sub/t.as': T,
      'node_modules/lib-a/sub/u.as': USES('U', './t'),
    })
    expect(await warnings(root, ['main.as', 'r.as'], 'r.as')).toEqual([
      OTHER('lib-a/sub/t.as', 'lib-a/sub/u.as'),
    ])
  })

  it('files of both: one warning each, a dependency type imported from its users only', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      'main.as': "import { U } from 'lib-a/u'\nexport interface M {\n  u: U\n}\n",
      'p.as': USES('P', 'lib-a/t'),
      'r.as': BLOCK('lib-a/t'),
    })
    installLib(root, { 't.as': T, 'u.as': USES('U', './t') })
    expect(await warnings(root, ['main.as', 'p.as', 'r.as'], 'r.as')).toEqual([
      LOCAL('lib-a/t.as', './p.as', 'the files using "T"'),
      OTHER('lib-a/t.as', 'lib-a/u.as'),
    ])
  })
})

describe("the config's generated files", () => {
  /** A generated file declaring `T` and using it. */
  const GEN = `${T}export interface G {\n  t: T\n}\n`
  const tree = (files: Record<string, string> = {}) =>
    makeTree({ 'gen/t.as': GEN, 'r.as': BLOCK('./gen/t'), ...files })

  it('their uses do not count', async () => {
    const root = tree()
    const entries = ['gen/t.as', 'r.as']
    expect(await warnings(root, entries, 'r.as')).toEqual([
      UNADVISED('./gen/t.as', './gen/t.as', './gen/t.as or from the files using "T"'),
    ])
    expect(await warnings(root, entries, 'r.as', { generated: ['gen/**'] })).toEqual([])
  })

  it('files of the app still warn, not advised to import from the generated file', async () => {
    const root = tree({ 'p.as': USES('P', './gen/t') })
    expect(
      await warnings(root, ['gen/t.as', 'p.as', 'r.as'], 'r.as', { generated: ['gen/**'] })
    ).toEqual([LOCAL('./gen/t.as', './p.as', 'the files using "T"')])
  })

  it('a declaring file not generated: still advised, a generated file using the type not named', async () => {
    const root = makeTree({
      't.as': T,
      'gen/u.as': USES('U', '../t'),
      'p.as': USES('P', './t'),
      'r.as': BLOCK('./t'),
    })
    expect(
      await warnings(root, ['gen/u.as', 'p.as', 'r.as'], 'r.as', { generated: ['gen/**'] })
    ).toEqual([LOCAL('./t.as', './p.as', './t.as or from the files using "T"')])
  })

  it('files of another package: their warning stays, even when matched', async () => {
    const root = makeTree({
      'app/package.json': pkg('app'),
      'app/main.as': "import { U } from '../lib/u'\nexport interface M {\n  u: U\n}\n",
      'app/gen/p.as': USES('P', '../../lib/t'),
      'app/r.as': BLOCK('../lib/t'),
      'lib/package.json': pkg('lib'),
      'lib/t.as': T,
      'lib/u.as': USES('U', './t'),
    })
    const app = path.join(root, 'app')
    const entries = ['main.as', 'gen/p.as', 'r.as']
    expect(await warnings(app, entries, 'r.as')).toEqual([
      LOCAL('lib/t.as', './gen/p.as', 'the files using "T"'),
      OTHER('lib/t.as', 'lib/u.as'),
    ])
    // (the generated file of the block's own package no longer counts; the other package's does)
    expect(await warnings(app, entries, 'r.as', { generated: ['gen/**', '../lib/**'] })).toEqual([
      OTHER('lib/t.as', 'lib/u.as'),
    ])
  })

  it("a plugin's entries are added to the config's", async () => {
    const root = tree({ 'plugin/u.as': USES('U', '../gen/t') })
    const entries = ['gen/t.as', 'plugin/u.as', 'r.as']
    const plugin = { name: 'gen', config: () => ({ generated: ['plugin/**'] }) }
    expect(
      await warnings(root, entries, 'r.as', { generated: ['gen/**'], plugins: [plugin] })
    ).toEqual([])
    expect(await warnings(root, entries, 'r.as', { generated: ['gen/**'] })).toEqual([
      LOCAL('./gen/t.as', './plugin/u.as', 'the files using "T"'),
    ])
  })
})

/** A block re-exporting `T` (imported from `from`), labelling `a` with `label`. */
const EXPORTED = (from: string, label = 'r') =>
  `import { T } from '${from}'\nexport annotate T {\n  @meta.label '${label}'\n  a\n}\n`

// `export annotate T {}` re-exports T (since 0.2.34): a file importing T from the block's file —
// directly, or from a file re-exporting it from there — imports the block, so it is never named;
// a file importing T from elsewhere still is, and the warning names the fix.
/** A block on the alias `A` (of `./a`), exported or not. */
const onAlias = (exported: boolean) =>
  `import { A } from './a'\n${exported ? 'export ' : ''}annotate A {\n  @meta.label 'r'\n  a\n}\n`

describe('a block re-exporting its target (export annotate)', () => {
  it("a file importing the type from the block's file, directly or not: no warning", async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': T,
      'r.as': EXPORTED('./t'),
      'p.as': USES('P', './r'),
      // (a chain of re-exports: q imports T from r2, which imports it from r)
      'r2.as': EXPORTED('./r', 'r2'),
      'q.as': USES('Q', './r2'),
    })
    const entries = ['t.as', 'r.as', 'p.as', 'r2.as', 'q.as']
    expect(await warnings(root, entries, 'r.as')).toEqual([])
    // (p imports T from r, not from r2: r2's block is not in a build of p)
    expect(await warnings(root, entries, 'r2.as')).toEqual([
      LOCAL('./t.as', './p.as', './t.as or from the files using "T"', true),
    ])
  })

  it('a file importing the type from the declaring file still warns: import it from this file', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': T,
      'r.as': EXPORTED('./t'),
      'p.as': USES('P', './t'),
      'q.as': USES('Q', './r'),
    })
    expect(await warnings(root, ['p.as', 'q.as', 'r.as'], 'r.as')).toEqual([
      LOCAL('./t.as', './p.as', './t.as or from the files using "T"', true),
    ])
  })

  it("files importing the type through a re-export are users for another block's warning", async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': T,
      'r.as': EXPORTED('./t'),
      'p.as': USES('P', './r'),
      'b.as': BLOCK('./t'),
    })
    const entries = ['p.as', 'r.as', 'b.as']
    expect(await warnings(root, entries, 'b.as')).toEqual([
      LOCAL('./t.as', './p.as', './t.as or from the files using "T"'),
    ])
    expect(await warnings(root, entries, 'r.as')).toEqual([])
  })

  it('two files re-exporting the same type: each names the files importing it from the other', async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': T,
      'r1.as': EXPORTED('./t', 'r1'),
      'r2.as': EXPORTED('./t', 'r2'),
      'p.as': USES('P', './r1'),
      'q.as': USES('Q', './r2'),
    })
    const entries = ['r1.as', 'r2.as', 'p.as', 'q.as']
    expect(await warnings(root, entries, 'r1.as')).toEqual([
      LOCAL('./t.as', './q.as', './t.as or from the files using "T"', true),
    ])
    expect(await warnings(root, entries, 'r2.as')).toEqual([
      LOCAL('./t.as', './p.as', './t.as or from the files using "T"', true),
    ])
  })

  it("a type of another package: re-exported for your own files, that package's warning unchanged", async () => {
    const root = makeTree({
      'package.json': pkg('app'),
      'main.as':
        "import { U } from 'lib-a/u'\nimport { T } from './r'\nexport interface M {\n  u: U\n  t: T\n}\n",
      'r.as': EXPORTED('lib-a/t'),
    })
    installLib(root, { 't.as': T, 'u.as': USES('U', './t') })
    expect(await warnings(root, ['main.as', 'r.as'], 'r.as')).toEqual([
      OTHER('lib-a/t.as', 'lib-a/u.as'),
    ])
  })

  it('the declaring file the only one listed: not advised to import the type from this file', async () => {
    const own = `${T}export interface P {\n  t: T\n}\n`
    for (const block of [BLOCK('./t'), EXPORTED('./t')]) {
      const root = makeTree({ 'package.json': pkg('app'), 't.as': own, 'r.as': block })
      expect(await warnings(root, ['t.as', 'r.as'], 'r.as')).toEqual([
        UNADVISED('./t.as', './t.as', './t.as or from the files using "T"'),
      ])
    }
    // (another file listed too: advised)
    const root = makeTree({
      'package.json': pkg('app'),
      't.as': own,
      'r.as': BLOCK('./t'),
      'q.as': USES('Q', './t'),
    })
    expect(await warnings(root, ['t.as', 'r.as', 'q.as'], 'r.as')).toEqual([
      LOCAL('./t.as', './q.as, ./t.as', './t.as or from the files using "T"'),
    ])
  })

  it('a block on a plain alias, its files using the aliased type: not advised to export it', async () => {
    for (const exported of [false, true]) {
      const root = makeTree({
        'package.json': pkg('app'),
        't.as': T,
        'a.as': "import { T } from './t'\nexport type A = T\n",
        'r.as': onAlias(exported),
        'p.as': USES('P', './t'),
      })
      // (the alias's file uses `T` too)
      expect(await warnings(root, ['p.as', 'a.as', 'r.as'], 'r.as')).toEqual([
        UNADVISED('./t.as', './a.as, ./p.as', './t.as or from the files using "T"'),
      ])
    }
  })
})
