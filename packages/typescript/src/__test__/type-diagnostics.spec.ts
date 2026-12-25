import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'

import { boundCheck } from '../../test/compiled-engine'
import { tsPlugin } from '../plugin'

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** A build of `files` in a directory of its own. */
async function repoOf(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-type-diagnostics-'))
  dirs.push(dir)
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), text)
  }
  const plugins = [tsPlugin({ compileValidators: true })]
  return { dir, repo: await build({ rootDir: dir, entries: Object.keys(files), plugins }) }
}

/** The errors of `files`, as `line: message` (lines from 1). */
async function errorsOf(files: Record<string, string> | string): Promise<string[]> {
  const { repo } = await repoOf(typeof files === 'string' ? { 'a.as': files } : files)
  return [...(await repo.diagnostics()).values()]
    .flat()
    .filter(m => m.severity === 1)
    .map(m => `${m.range.start.line + 1}: ${m.message}`)
}

const circular = (name: string) =>
  `Circular type "${name}": it contains itself with no object, array or tuple in between`

describe('a union that contains itself', () => {
  it('is an error at each type of the cycle', async () => {
    const both = [`1: ${circular('A')}`, `2: ${circular('B')}`]
    for (const [source, expected] of [
      ['type A = string | A', [`1: ${circular('A')}`]],
      ['type A = string | B\ntype B = number | A\ninterface H { a: A }', both],
      ['type A = string | (number | B)\ntype B = A', both],
      ['type A = { x: string } & (B | string)\ntype B = { y: string } | A', both],
      ['type A = string | C\nannotate A as C {}', [`1: ${circular('A')}`]],
      ['type B = number | W.x\ninterface W { x: string | B }', [`1: ${circular('B')}`]],
    ] as const) {
      expect(await errorsOf(source), source).toEqual(expected)
    }
    expect(
      await errorsOf({
        'a.as': "import { B } from './b'\nexport type A = string | B",
        'b.as': "import { A } from './a'\nexport type B = number | A",
      })
    ).toEqual([`2: ${circular('A')}`, `2: ${circular('B')}`])
  })

  it('is fine through an object, an array or a tuple, and when a branch is shared', async () => {
    const source = `
type Json = string | null | Json[] | { [*]: Json }
type Pair = string | [Pair, number]
type U = string | Wrap
interface Wrap { u: U }
type S = string | number
type T = S | (S | boolean)
`
    expect(await errorsOf(source)).toEqual([])
  })

  it('an alias of itself or an operand of its own merge is reported once', async () => {
    expect(await errorsOf('type A = B\ntype B = A')).toHaveLength(2)
    expect(await errorsOf('type A = { x: string } & A')).toHaveLength(1)
  })
})

describe('names', () => {
  it('a prop named like a member every object inherits is an error, at any depth', async () => {
    const source = `
interface A {
  constructor: string
  b: { toString?: string }[]
  c: string | { valueOf: number }
  name: string
  prototype: string
}
type B = { hasOwnProperty: boolean }
`
    const message = (name: string) =>
      `"${name}" is a name every object inherits: a prop cannot have it`
    expect(await errorsOf(source)).toEqual([
      `3: ${message('constructor')}`,
      `4: ${message('toString')}`,
      `5: ${message('valueOf')}`,
      `9: ${message('hasOwnProperty')}`,
    ])
  })

  it('a reserved word is no type name', async () => {
    const source = 'interface delete { a: string }\ntype class = string\nannotate delete as new {}'
    expect(await errorsOf(source)).toEqual(
      ['delete', 'class', 'new'].map(
        (name, i) => `${i + 1}: "${name}" is a reserved word: a type cannot have this name`
      )
    )
    expect(await errorsOf('interface A { delete: string, class?: number }')).toEqual([])
  })

  it('types named like the globals generated code uses', async () => {
    const { dir, repo } = await repoOf({
      'a.as': `
export interface Map { a: string }
export interface Array { items: Object[], size: number }
export interface Object { b: string }
export interface Number { c: number }
export type Partial = string | Map
@expect.minKeys 1
export interface Root {
  m: Map
  a: Array
  n: Number
  p: Partial
}
`,
    })
    for (const format of ['js', 'dts'] as const) {
      const [out] = await repo.generate({ format })
      writeFileSync(path.join(dir, format === 'js' ? 'a.as.js' : 'a.as.d.ts'), out.content)
    }
    const { Root } = await import(path.join(dir, 'a.as.js'))
    expect(boundCheck(Root)).not.toBeNull()
    const value = { m: { a: 'x' }, a: { items: [{ b: 'y' }], size: 1 }, n: { c: 1 }, p: 'z' }
    expect(Root.validator().validate(value, true)).toBe(true)
    expect(Root.validator().validate({ ...value, n: { c: Infinity } }, true)).toBe(false)

    writeFileSync(
      path.join(dir, 'use.ts'),
      "import { Root } from './a.as'\nRoot.validator({ errorLimit: 1 })\nexport const p: Root['p'] = 'x'"
    )
    const globals = path.resolve(__dirname, '../../test/fixtures/atscript.d.ts')
    const program = ts.createProgram([path.join(dir, 'use.ts'), globals], {
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      types: [],
      paths: { '@atscript/typescript/utils': [path.resolve(__dirname, '../utils.ts')] },
    })
    const messages = ts
      .getPreEmitDiagnostics(program)
      .filter(d => d.file?.fileName.startsWith(dir))
      .map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    expect(messages).toEqual([])
  }, 60_000)
})

describe('a type needed from another file that does not export it', () => {
  const message = (name: string, file = './a.as') =>
    `Type "${name}" (declared in ${file}) is not exported but is required here — export it`
  const base = `interface B { b: string }
export interface M extends B { m: string }
export type And = B & { x: string }
export annotate M as Copy {}
interface H { h: string }
export interface Uses { h: H }
export interface G extends H { g: string }
export interface Plain { p: string }
`

  it('is an error where its fields are taken', async () => {
    const imp = "import { M, And, Copy, Uses, G, Plain } from './a'\n"
    for (const [source, expected] of [
      ['export interface N extends M { n: string }', [`2: ${message('B')}`]],
      ['type N = M & Plain', [`2: ${message('B')}`]],
      ['type N = { f: string | (And & Plain)[] }', [`2: ${message('B')}`]],
      [
        'type P = M\ninterface Q { q: string }\ninterface N extends Q, P {}',
        [`4: ${message('B')}`],
      ],
      // (fine: reached through an exported type's field, a reference, a copy)
      ['type N = Uses & Plain', []],
      ['interface N { m: M, a: And[], c: Copy | null }', []],
      ['type N = M', []],
      // (the generated JS reaches `H` through the field `Uses.h`)
      ['interface N extends G { n: string }', []],
    ] as const) {
      expect(await errorsOf({ 'a.as': base, 'b.as': imp + source }), source).toEqual(expected)
    }
  })

  it('names the file, also through one in between', async () => {
    const files = {
      'a.as': base,
      'b.as': "import { M } from './a'\nexport interface N extends M { n: string }",
      'c.as': "import { N } from './b'\nexport interface O extends N { o: string }",
    }
    expect(await errorsOf(files)).toEqual([`2: ${message('B')}`, `2: ${message('B')}`])
    // (the generated module fails with the same)
    const { repo } = await repoOf(files)
    await expect(repo.generate({ format: 'js' })).rejects.toThrow('is not exported but is required')
    expect(
      await errorsOf({ ...files, 'a.as': base.replace('interface B', 'export interface B') })
    ).toEqual([])
  })
})
