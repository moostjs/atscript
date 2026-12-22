import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** The tsc messages of `use` (a module beside `a.as`) and of the `.d.ts` generated for `source`. */
async function check(source: string, use: string[]): Promise<string[]> {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dts-patterns-'))
  dirs.push(dir)
  writeFileSync(path.join(dir, 'a.as'), source)
  const repo = await build({ rootDir: dir, entries: ['a.as'], plugins: [tsPlugin()] })
  const [out] = await repo.generate({ format: 'dts' })
  // (its `/// <reference path="./a.as" />` names the source for editors; tsc does not read `.as`)
  writeFileSync(
    path.join(dir, 'a.as.d.ts'),
    out.content.replace(/^\/\/\/ <reference path=.*\n/m, '')
  )
  writeFileSync(path.join(dir, 'use.ts'), use.join('\n'))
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
  return ts
    .getPreEmitDiagnostics(program)
    .filter(d => d.file?.fileName.startsWith(dir))
    .map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
}

describe('.d.ts of an interface with pattern props', () => {
  const source = `
export interface Settings {
  owner: {
    name: string
    age: number
  }
  title?: string
  tags: { label: string, color?: string }[]
  [/^x-/]: string
}
export type Alias = {
  id?: number
  [/^y-/]: { a: string, b: number }
}
`
  it('is valid TypeScript, usable with the runtime utilities', async () => {
    const messages = await check(source, [
      "import { Alias, Settings } from './a.as'",
      "import { buildJsonSchema, coerceForType, flattenAnnotatedType, serializeAnnotatedType, Validator, type TAtscriptDataType } from '@atscript/typescript/utils'",
      "export const s: Settings = { owner: { name: 'a', age: 1 }, tags: [], 'x-a': 'b' }",
      "export const a: Alias = { id: 1, 'y-a': { a: 'x', b: 1 } }",
      'export const used = [buildJsonSchema(Settings), serializeAnnotatedType(Settings), flattenAnnotatedType(Settings), coerceForType(Settings, {}), new Validator(Settings), buildJsonSchema(Alias), new Validator(Alias)]',
      'export const data: TAtscriptDataType<typeof Settings> = s',
      'declare const x: unknown',
      'if (Settings.validator().validate(x, true)) {',
      '  const age: number = x.owner.age',
      '  const title: string | undefined = x.title',
      '  console.log(age, title)',
      '}',
    ])
    expect(messages).toEqual([])
  }, 60_000)

  it('still checks the values', async () => {
    const messages = await check(source, [
      "import type { Settings } from './a.as'",
      "export const s: Settings = { owner: { name: 'a', age: '1' }, tags: [] }",
    ])
    expect(messages).toEqual(["Type 'string' is not assignable to type 'number'."])
  }, 60_000)
})
