import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'

import { tsPlugin, type TTsPluginOptions } from '../plugin'
import type { TAtscriptAnnotatedType, TAtscriptTypeObject } from '../runtime/annotated-type'

/*
 * `export annotate Coffee { … }` (since 0.2.34): the block's module applies the block, as any
 * mutating block's, and re-exports the SAME `Coffee` — `export { Coffee }` of its import in the
 * `.js` and the `.d.ts`; a `Coffee` declared in the block's file is exported by its declaration —:
 * importing `Coffee` from the block's module gives the original class, and loads the block before
 * any use.
 */

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/**
 * Compiles `files` (no error diagnostics), writes the generated JS and `.d.ts`: their texts by
 * file name, the directory, and a loader of the generated modules.
 */
async function compile(files: Record<string, string>, opts?: TTsPluginOptions) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-reexport-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), content)
  }
  const repo = await build({
    rootDir: dir,
    entries: Object.keys(files),
    plugins: [tsPlugin(opts ?? { jsonSchema: false })],
  })
  const diagnostics = await repo.diagnostics()
  expect([...diagnostics.values()].flat().filter(m => m.severity === 1)).toEqual([])
  const js: Record<string, string> = {}
  for (const file of await repo.generate({ format: 'js' })) {
    const name = path.basename(file.source)
    writeFileSync(path.join(dir, `${name}.js`), file.content)
    js[name] = file.content
  }
  const dts: Record<string, string> = {}
  for (const file of await repo.generate({ format: 'dts' })) {
    const name = path.basename(file.source)
    // (its `/// <reference path="./x.as" />` names the source for editors; tsc does not read `.as`)
    writeFileSync(
      path.join(dir, `${name}.d.ts`),
      file.content.replace(/^\/\/\/ <reference path=.*\n/m, '')
    )
    dts[name] = file.content
  }
  const load = (name: string) =>
    import(path.join(dir, `${name}.js`)) as Promise<Record<string, TAtscriptAnnotatedType>>
  return { dir, js, dts, load }
}

/** The TypeScript errors of `source` (file `use.ts` in `dir`, beside the generated `.d.ts`). */
function typeErrors(dir: string, source: string): string[] {
  writeFileSync(path.join(dir, 'use.ts'), source)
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

type T = TAtscriptAnnotatedType
const props = (t: T) => (t.type as TAtscriptTypeObject).props
const prop = (t: T, ...names: string[]) => names.reduce((n, name) => props(n).get(name)!, t)
const label = (t: T) => t.metadata.get('meta.label')

const COFFEE = "export interface Coffee {\n  @meta.label 'Declared'\n  name: string\n}\n"
const ROASTERY = `import { Coffee } from './coffee'

@meta.label 'Roasted'
export annotate Coffee {
  @meta.label 'Name'
  @expect.maxLength 3
  name
}
`
const ROW = "import { Coffee } from './roastery.ui'\nexport interface Row {\n  coffee: Coffee\n}\n"

describe('export annotate: generated code', () => {
  it('the .js applies the block and re-exports the imported class; the .d.ts re-exports it', async () => {
    const { js, dts } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'row.as': ROW,
    })
    const mod = js['roastery.ui.as']
    expect(mod).toContain('import { Coffee } from "./coffee.as"')
    // (the block, as a mutating block's: data the runtime applies to `Coffee`)
    expect(mod).toMatch(/\$blk\(\$R, 0, Coffee, /)
    expect(mod).toContain('export { Coffee }')
    // (no class of its own: the very `Coffee`)
    expect(mod).not.toMatch(/class Coffee/)
    expect(js['row.as']).toContain('import { Coffee } from "./roastery.ui.as"')
    const types = dts['roastery.ui.as']
    expect(types).toContain('import { Coffee } from "./coffee.as"')
    expect(types).toContain('export { Coffee }')
    expect(types).not.toMatch(/class Coffee/)
  })

  // WHY: a `.d.ts` with an `export { … }` statement exports only what it marks or names — any
  // other `.d.ts` exports every declaration — so the block file's own declarations (an exported
  // type's namespace, a type it does not export) must stay importable, as in any other file.
  it('the .d.ts type-checks: one Coffee type and class, the other declarations still exported', async () => {
    const { dir, dts } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as': `${ROASTERY}\nexport type Roast = 'light' | 'dark'\ntype Grade = string\n`,
      'row.as': ROW,
    })
    expect(dts['roastery.ui.as']).toContain('export declare namespace Roast')
    expect(dts['roastery.ui.as']).toContain('export type Grade = string')
    const errors = typeErrors(
      dir,
      [
        "import { Coffee, Roast, Grade } from './roastery.ui.as'",
        "import { Coffee as Declared } from './coffee.as'",
        "import { Row } from './row.as'",
        'type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false',
        'export const sameType: Eq<Coffee, Declared> = true',
        'export const sameClass: typeof Declared = Coffee',
        "export const row: Row = { coffee: { name: 'abc' } satisfies Declared }",
        'export const roast = Roast.validator()',
        "export const grade: Grade = 'A'",
        'export class Special extends Coffee {}',
      ].join('\n')
    )
    expect(errors).toEqual([])
  }, 60_000)

  it('importing from the block file: the original class, the block applied before any use', async () => {
    const { load } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'row.as': ROW,
    })
    // (the importer loaded first: it alone brings the block)
    const { Row } = await load('row.as')
    const { Coffee } = await load('coffee.as')
    const ref = prop(Row, 'coffee')
    expect(ref.ref?.type()).toBe(Coffee)
    const reExported = await load('roastery.ui.as')
    expect(reExported.Coffee).toBe(Coffee)
    expect(label(Coffee)).toBe('Roasted')
    expect(label(prop(Coffee, 'name'))).toBe('Name')
    expect(label(prop(Row, 'coffee', 'name'))).toBe('Name')
    expect(Row.validator().validate({ coffee: { name: 'abc' } }, true)).toBe(true)
    expect(Row.validator().validate({ coffee: { name: 'abcd' } }, true)).toBe(false)
  })

  it('a bundled JSON schema of an importer reads the block through the re-export', async () => {
    const { js, load } = await compile(
      { 'coffee.as': COFFEE, 'roastery.ui.as': ROASTERY, 'row.as': ROW },
      { jsonSchema: 'bundle' }
    )
    // (built at build time, the re-exported class read through the block's module)
    expect(js['row.as']).toContain('"maxLength":3')
    const { Row } = await load('row.as')
    const schema = Row.toJsonSchema() as {
      $defs: { Coffee: { title?: string; properties: { name: { maxLength?: number } } } }
    }
    expect(schema.$defs.Coffee.title).toBe('Roasted')
    expect(schema.$defs.Coffee.properties.name.maxLength).toBe(3)
  })
})

describe('export annotate: edge cases', () => {
  it('a target declared in the block file (not exported): its class exported', async () => {
    const { js, dts, load } = await compile({
      'roastery.ui.as':
        "interface Coffee {\n  name: string\n}\n\nexport annotate Coffee {\n  @meta.label 'Name'\n  name\n}\n",
      'row.as': ROW,
    })
    // (exported by its declaration: no re-export statement)
    expect(js['roastery.ui.as']).toMatch(/\nexport class Coffee /)
    expect(js['roastery.ui.as']).not.toContain('export {')
    expect(dts['roastery.ui.as']).toMatch(/\nexport declare class Coffee /)
    expect(dts['roastery.ui.as']).not.toContain('export {')
    const { Row } = await load('row.as')
    const { Coffee } = await load('roastery.ui.as')
    expect(prop(Row, 'coffee').ref?.type()).toBe(Coffee)
    expect(label(prop(Coffee, 'name'))).toBe('Name')
  })

  it('a target that is a plain alias declared in the block file: the aliased class', async () => {
    const { js, load } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as':
        "import { Coffee } from './coffee'\ntype Brew = Coffee\n\nexport annotate Brew {\n  @meta.label 'Brew'\n  name\n}\n",
    })
    // (a bare alias is its target: exported under the alias's name)
    expect(js['roastery.ui.as']).toContain('export { Coffee as Brew }')
    const { Brew } = await load('roastery.ui.as')
    const { Coffee } = await load('coffee.as')
    expect(Brew).toBe(Coffee)
    expect(label(prop(Coffee, 'name'))).toBe('Brew')
  })

  it('a block with @annotate.reset: the importer reads the type without the reset annotation', async () => {
    const { load } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as':
        "import { Coffee } from './coffee'\nexport annotate Coffee {\n  @annotate.reset 'meta.label'\n  name\n}\n",
      'row.as': ROW,
    })
    const { Row } = await load('row.as')
    expect(label(prop(Row, 'coffee', 'name'))).toBeUndefined()
    const { Coffee } = await load('coffee.as')
    expect(label(prop(Coffee, 'name'))).toBeUndefined()
  })

  it("a path block (`export annotate Order { items.origin }`): the referrer's override", async () => {
    const { load } = await compile({
      'order.as':
        'export interface Item {\n  origin: string\n}\nexport interface Order {\n  items: Item[]\n}\n',
      'order.ui.as':
        "import { Order } from './order'\nexport annotate Order {\n  @meta.label 'Origin'\n  items.origin\n}\n",
      'list.as':
        "import { Order } from './order.ui'\nexport interface List {\n  orders: Order[]\n}\n",
    })
    const { List } = await load('list.as')
    const { Order, Item } = await load('order.as')
    const reExported = await load('order.ui.as')
    expect(reExported.Order).toBe(Order)
    const item = (prop(Order, 'items').type as { of: T }).of
    expect(label(prop(item, 'origin'))).toBe('Origin')
    // (Order's own override: Item itself is not annotated)
    expect(label(prop(Item, 'origin'))).toBeUndefined()
    expect((prop(List, 'orders').type as { of: T }).of.ref?.type()).toBe(Order)
  })

  it('two annotate files re-exporting the same type: one class, both blocks applied', async () => {
    const { load } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'cafe.ui.as':
        "import { Coffee } from './coffee'\n@meta.description 'Served'\nexport annotate Coffee {}\n",
      'row.as': ROW,
      'menu.as':
        "import { Coffee } from './cafe.ui'\nexport interface Menu {\n  coffee: Coffee\n}\n",
    })
    const { Row } = await load('row.as')
    const { Menu } = await load('menu.as')
    const { Coffee } = await load('coffee.as')
    const [roastery, cafe] = await Promise.all([load('roastery.ui.as'), load('cafe.ui.as')])
    expect(roastery.Coffee).toBe(Coffee)
    expect(cafe.Coffee).toBe(Coffee)
    expect(prop(Menu, 'coffee').ref?.type()).toBe(prop(Row, 'coffee').ref?.type())
    expect(label(Coffee)).toBe('Roasted')
    expect(Coffee.metadata.get('meta.description')).toBe('Served')
  })
})

/** A block on `name` (its own entry on `name`), exported or not. */
const block = (name: string, exported: boolean) =>
  `${exported ? 'export ' : ''}annotate ${name} {\n  @meta.label '${exported}'\n  name\n}\n`

describe('export annotate: other blocks, chains, kinds, cycles', () => {
  // WHY: `export { X }` written once per re-exporting block — another (plain) block on X in the
  // same file wrote it again, a "Duplicate identifier" for TypeScript.
  it('a plain block beside the exported one: one `export { X }`, either order, an alias too', async () => {
    const cases: Array<[string, Record<string, string>]> = [
      [
        'Coffee',
        {
          'r.as': `import { Coffee } from './coffee'\n${block('Coffee', false)}${block('Coffee', true)}`,
        },
      ],
      [
        'Coffee',
        {
          'r.as': `import { Coffee } from './coffee'\n${block('Coffee', true)}${block('Coffee', false)}`,
        },
      ],
      [
        'Brew',
        {
          'brew.as': "import { Coffee } from './coffee'\nexport type Brew = Coffee\n",
          'r.as': `import { Brew } from './brew'\n${block('Brew', false)}${block('Brew', true)}`,
        },
      ],
    ]
    for (const [name, files] of cases) {
      const { dir, js, dts } = await compile({ 'coffee.as': COFFEE, ...files })
      const count = (text: string) => text.split(`export { ${name} }`).length - 1
      expect([count(js['r.as']), count(dts['r.as'])]).toEqual([1, 1])
      const errors = typeErrors(
        dir,
        `import { ${name} } from './r.as'\nexport const x: ${name} = { name: 'a' }\n`
      )
      expect(errors).toEqual([])
    }
  }, 60_000)

  it('a chain of two re-exports: the original class and type, both blocks applied', async () => {
    const { dir, js, dts, load } = await compile({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'shop.ui.as':
        "import { Coffee } from './roastery.ui'\n@meta.description 'Shop'\nexport annotate Coffee {}\n",
      'row.as': "import { Coffee } from './shop.ui'\nexport interface Row {\n  coffee: Coffee\n}\n",
    })
    expect(js['shop.ui.as']).toContain('import { Coffee } from "./roastery.ui.as"')
    expect(js['shop.ui.as']).toContain('export { Coffee }')
    expect(dts['shop.ui.as']).toContain('export { Coffee }')
    const { Row } = await load('row.as')
    const { Coffee } = await load('coffee.as')
    const shop = await load('shop.ui.as')
    expect(shop.Coffee).toBe(Coffee)
    expect(prop(Row, 'coffee').ref?.type()).toBe(Coffee)
    expect(label(Coffee)).toBe('Roasted')
    expect(Coffee.metadata.get('meta.description')).toBe('Shop')
    const errors = typeErrors(
      dir,
      [
        "import { Coffee } from './shop.ui.as'",
        "import { Coffee as Declared } from './coffee.as'",
        'type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false',
        'export const sameType: Eq<Coffee, Declared> = true',
        'export const sameClass: typeof Declared = Coffee',
      ].join('\n')
    )
    expect(errors).toEqual([])
  }, 60_000)

  it('a primitive alias, a union, an array and an `as` copy re-exported: the same types', async () => {
    const { dir, js, dts, load } = await compile({
      'types.as': [
        'export interface Coffee {\n  name: string\n}',
        'export type Code = string',
        "export type Roast = 'light' | 'dark'",
        'export type Beans = Coffee[]',
        "export annotate Coffee as CoffeeForm {\n  @meta.label 'Form'\n  name\n}",
        '',
      ].join('\n'),
      'types.ui.as': [
        "import { Code, Roast, Beans, CoffeeForm } from './types'",
        "@meta.label 'Code'\nexport annotate Code {}",
        "@meta.label 'Roast'\nexport annotate Roast {}",
        "@meta.label 'Beans'\nexport annotate Beans {}",
        "export annotate CoffeeForm {\n  @meta.label 'Form UI'\n  name\n}",
        '',
      ].join('\n'),
    })
    const names = ['Code', 'Roast', 'Beans', 'CoffeeForm']
    for (const name of names) {
      expect(js['types.ui.as']).toContain(`export { ${name} }`)
      expect(dts['types.ui.as']).toContain(`export { ${name} }`)
    }
    const ui = await load('types.ui.as')
    const declared = await load('types.as')
    for (const name of names) {
      expect(ui[name]).toBe(declared[name])
    }
    expect([label(ui.Code), label(ui.Roast), label(ui.Beans)]).toEqual(['Code', 'Roast', 'Beans'])
    expect(label(prop(ui.CoffeeForm, 'name'))).toBe('Form UI')
    expect(label(prop(declared.Coffee, 'name'))).toBeUndefined()
    const errors = typeErrors(
      dir,
      [
        "import { Code, Roast, Beans, CoffeeForm } from './types.ui.as'",
        "import * as D from './types.as'",
        'type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false',
        'export const types: [Eq<Code, D.Code>, Eq<Roast, D.Roast>, Eq<Beans, D.Beans>, Eq<CoffeeForm, D.CoffeeForm>] = [true, true, true, true]',
        'export const classes: [typeof D.Roast, typeof D.CoffeeForm] = [Roast, CoffeeForm]',
        "export const values: [Code, Roast, Beans] = ['c', 'light', [{ name: 'a' }]]",
        "export const invalid: Roast = 'burnt'",
      ].join('\n')
    )
    // (the union's values only)
    expect(errors).toEqual([`Type '"burnt"' is not assignable to type 'Roast'.`])
  }, 60_000)

  // WHY: a `.d.ts` with an `export { … }` statement exports only what it marks: the re-exporting
  // file's own declarations, exported or not, stay importable as from any other file's `.d.ts`.
  it("the re-exporting file's own declarations not exported: still importable from its .d.ts", async () => {
    const own = 'interface Local {\n  a: string\n}\nannotate Local as Copy {}\n'
    for (const blocks of [ROASTERY, ROASTERY.replace('export annotate', 'annotate')]) {
      const { dir, dts } = await compile({
        'coffee.as': COFFEE,
        'roastery.ui.as': `${blocks}${own}`,
      })
      const reExports = blocks.includes('export annotate')
      expect(dts['roastery.ui.as'].includes('export { Coffee }')).toBe(reExports)
      if (reExports) {
        expect(dts['roastery.ui.as']).toMatch(/\nexport declare class Local /)
        expect(dts['roastery.ui.as']).toMatch(/\nexport declare class Copy /)
      }
      const errors = typeErrors(
        dir,
        [
          "import { Local, Copy } from './roastery.ui.as'",
          "export const local: Local = { a: 'x' }",
          "export const copy: Copy = { a: 'x' }",
          'export const validator = Copy.validator()',
        ].join('\n')
      )
      expect(errors).toEqual([])
    }
  }, 60_000)

  it('a re-export inside an import cycle: one class, the block applied, at runtime', async () => {
    const { load } = await compile({
      // (coffee.as imports from the block's file, which imports Coffee from it)
      'coffee.as':
        "import { Roast } from './roastery.ui'\nexport interface Coffee {\n  name: string\n  roast?: Roast\n}\n",
      'roastery.ui.as': `${ROASTERY}export type Roast = 'light' | 'dark'\n`,
      'row.as': ROW,
    })
    const { Row } = await load('row.as')
    const { Coffee } = await load('coffee.as')
    const roastery = await load('roastery.ui.as')
    expect(roastery.Coffee).toBe(Coffee)
    expect(prop(Row, 'coffee').ref?.type()).toBe(Coffee)
    expect([label(Coffee), label(prop(Coffee, 'name'))]).toEqual(['Roasted', 'Name'])
    expect(Row.validator().validate({ coffee: { name: 'abc', roast: 'light' } }, true)).toBe(true)
    expect(Row.validator().validate({ coffee: { name: 'abcd' } }, true)).toBe(false)
    expect(Row.validator().validate({ coffee: { name: 'a', roast: 'burnt' } }, true)).toBe(false)
  })
})
