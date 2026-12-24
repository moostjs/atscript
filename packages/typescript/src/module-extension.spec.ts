import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { TTsPluginOptions } from './plugin'
import { tsPlugin } from './plugin'

// A project whose entry imports one relative module and one bare (packaged) module.
let root: string

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'atscript-module-extension-'))
  const pkg = path.join(root, 'node_modules', 'some-pkg')
  mkdirSync(pkg, { recursive: true })
  writeFileSync(
    path.join(pkg, 'package.json'),
    JSON.stringify({ name: 'some-pkg', exports: { './x.as': { atscript: './x.as' } } })
  )
  writeFileSync(path.join(pkg, 'x.as'), 'export interface X {\n  id: string\n}\n')
  writeFileSync(path.join(root, 'b.as'), 'export interface B {\n  id: string\n}\n')
  writeFileSync(
    path.join(root, 'a.as'),
    'import { B } from "./b"\nimport { X } from "some-pkg/x"\n\nexport interface A {\n  b: B\n  x: X\n}\n'
  )
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

async function render(format: 'js' | 'dts', opts?: TTsPluginOptions): Promise<string> {
  const repo = await build({ rootDir: root, entries: ['a.as'], plugins: [tsPlugin(opts)] })
  const out = await repo.generate({ format })
  return out.find(o => o.fileName.startsWith('a.as.'))!.content
}

describe('tsPlugin moduleExtension', () => {
  it('keeps `.as` for relative and bare imports by default', async () => {
    const js = await render('js')
    expect(js).toContain('from "./b.as"')
    expect(js).toContain('from "some-pkg/x.as"')
  })

  it('applies the extension to relative imports only', async () => {
    const js = await render('js', { moduleExtension: '.as.mjs' })
    expect(js).toContain('from "./b.as.mjs"')
    expect(js).toContain('from "some-pkg/x.as"')
    expect(js).not.toContain('some-pkg/x.as.mjs')
  })

  it('accepts `.as.js`', async () => {
    const js = await render('js', { moduleExtension: '.as.js' })
    expect(js).toContain('from "./b.as.js"')
    expect(js).toContain('from "some-pkg/x.as"')
  })

  it('the .d.ts names the module TypeScript finds the declarations of', async () => {
    const plain = await render('dts')
    expect(plain).toContain('from "./b.as"')
    expect(plain).toContain('from "some-pkg/x.as"')
    for (const moduleExtension of ['.as.js', '.as.mjs'] as const) {
      const dts = await render('dts', { moduleExtension })
      expect(dts).toContain('from "./b.as.js"')
      expect(dts).toContain('from "some-pkg/x.as"')
    }
  })

  it('the .d.ts files resolve with `nodenext` and `bundler`', async () => {
    const dir = path.join(root, 'types')
    mkdirSync(dir)
    const files = {
      'address.as': 'export interface Address { city: string }\nexport type Zip = string',
      // (`Address` is not imported by the user of `Base`: named by `import("…")`)
      'base.as': `import { Address } from './address'\nexport interface Base { address: Address }`,
      'user.as': `import { Base } from './base'\nimport { X } from 'some-pkg/x'\ninterface Own { x: X }\nexport interface User extends Own, Base {}`,
      're.as': `import { Address } from './address'\nexport annotate Address {\n@meta.label 'City'\ncity\n}\nexport annotate Address as Place { city }`,
    }
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(path.join(dir, name), text)
    }
    const repo = await build({
      rootDir: dir,
      entries: Object.keys(files),
      plugins: [tsPlugin({ moduleExtension: '.as.js' })],
    })
    for (const file of await repo.generate({ format: 'dts' })) {
      writeFileSync(path.join(dir, file.fileName), file.content)
    }
    expect(readFileSync(path.join(dir, 'user.as.d.ts'), 'utf8')).toContain(
      'address: import("./address.as.js").Address'
    )
    const pkg = path.join(root, 'node_modules', 'some-pkg')
    writeFileSync(path.join(pkg, 'x.as.d.ts'), 'export declare class X { id: string }\n')
    writeFileSync(
      path.join(pkg, 'package.json'),
      JSON.stringify({
        name: 'some-pkg',
        exports: { './x.as': { types: './x.as.d.ts', atscript: './x.as' } },
      })
    )
    writeFileSync(path.join(root, 'package.json'), '{ "type": "module" }')
    // (each assignment is an error unless its type is resolved: `any` would accept it)
    const main = path.join(dir, 'main.ts')
    writeFileSync(
      main,
      `import type { User } from './user.as.js'
import type { Address, Place } from './re.as.js'
declare const user: User
const wrong: number[] = [user.address.city, user.x.id]
const address: Address['city'] = 1
const place: Place['city'] = 1
`
    )
    const { ModuleKind, ModuleResolutionKind } = ts
    for (const [module, moduleResolution] of [
      [ModuleKind.NodeNext, ModuleResolutionKind.NodeNext],
      [ModuleKind.ESNext, ModuleResolutionKind.Bundler],
    ]) {
      const options = { module, moduleResolution, strict: true, skipLibCheck: true, noEmit: true }
      const program = ts.createProgram([main], { ...options, types: [] })
      const errors = program.getSemanticDiagnostics(program.getSourceFile(main))
      expect(errors.map(e => e.code)).toEqual([2322, 2322, 2322, 2322])
    }
  })
})
