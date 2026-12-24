import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'
import { block } from './dts-flat'

/*
 * What the `.d.ts` gives the DB layer's typings, compiled with tsc (`skipLibCheck: false`, no
 * global declaring `decimal` but the one `@atscript/typescript/utils` ships):
 * - `decimal` / `long` are `string` with a type-only `__exactNumeric` marker (global types of
 *   `@atscript/typescript/utils`, which every generated `.d.ts` imports): plain strings assign to
 *   them, they read as strings, and typed queries tell them from `string`;
 * - `__navProps` holds the target classes (`typeof Author`), so a relation's filter and `$with`
 *   read the target's statics — an inherited nav prop whose table is not in scope is reached
 *   through `import("./x.as")`;
 * - a `@db.view.writable` view has `static __write: typeof <its table>`;
 * - any type an inherited prop names that is not in scope in the view's file (not imported, its
 *   import unused, or shadowed by a local declaration) is reached through `import("./x.as")`;
 * - a package's `.as` is reached by the bare specifier it is imported by
 *   (`import("@acme/models/tables.as")`), in the generated JS modules too.
 */

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/**
 * The generated `.d.ts` of `files` (paths relative to a fresh directory; `@db.*` annotations
 * allowed without a spec), written beside them; the text of each by its `.as` path.
 */
async function dts(
  files: Record<string, string>
): Promise<{ dir: string; text: Record<string, string> }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dts-db-'))
  dirs.push(dir)
  for (const [name, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), source)
  }
  const repo = await build({
    rootDir: dir,
    entries: Object.keys(files),
    plugins: [tsPlugin()],
    unknownAnnotation: 'allow',
  })
  const diagnostics = await repo.diagnostics()
  const errors = [...diagnostics.values()].flat().filter(m => m.severity === 1)
  expect(errors.map(m => m.message)).toEqual([])
  const text: Record<string, string> = {}
  for (const out of await repo.generate({ format: 'dts' })) {
    const target = out.target ?? path.join(dir, out.fileName)
    writeFileSync(target, out.content)
    text[path.relative(dir, target).replace(/\.d\.ts$/, '')] = out.content
  }
  return { dir, text }
}

/**
 * The tsc messages of `use` (a module beside the generated files) and of the generated `.d.ts`
 * files.
 */
function check(dir: string, use: string[]): string[] {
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
    paths: {
      '@atscript/typescript/utils': [path.resolve(__dirname, '../utils.ts')],
      '@uniqu/core': [path.resolve(__dirname, '../../node_modules/@uniqu/core/dist/index.d.ts')],
    },
  })
  // (only the files under `dir`: checking the whole program would also check every lib file)
  return program
    .getSourceFiles()
    .filter(f => f.fileName.startsWith(dir))
    .flatMap(f => [...program.getSyntacticDiagnostics(f), ...program.getSemanticDiagnostics(f)])
    .map(
      d =>
        `${path.relative(dir, d.file!.fileName)}: TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`
    )
}

const EQ = 'type Eq<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false'
/**
 * Whether a field type carries the exact-number marker (`@uniqu/core`'s `ExactNumeric` check,
 * which lets `sum` / `avg` take it): `Eq` alone can't tell, a plain `string` and `decimal` assign
 * both ways.
 */
const EXACT =
  'type Exact<T> = [NonNullable<T>] extends [{ readonly __exactNumeric?: true }] ? true : false'

describe('.d.ts: extends', () => {
  it('compiles, and the type has the props of its parents', async () => {
    const { dir } = await dts({
      'a.as': `
export interface A {
  a: string
}
interface Other {
  o: number
}
type Alias = { t: string }
export interface B extends A, Other {
  b: string
}
export interface C extends B {
  c?: string
}
export interface D extends Alias {
  d: string
}
`,
    })
    expect(
      check(dir, [
        "import type { TAtscriptDataType } from '@atscript/typescript/utils'",
        "import { A, B, C, D } from './a.as'",
        "const c: C = { a: '', o: 1, b: '' }",
        'export const up: [A, B] = [c, c]',
        "export const d: D = { t: '', d: '' }",
        "export const data: TAtscriptDataType<typeof C> = { a: '', o: 1, b: '', c: '' }",
        "export const prop = C.type.props.get('o')",
        'const v: unknown = c',
        'if (C.validator().validate(v)) v.a.trim()',
        'export class Own extends C { more = this.a + this.b }',
        '// @ts-expect-error `a` is a string',
        "export const bad: C = { a: 1, o: 1, b: '' }",
      ])
    ).toEqual([])
  })
})

describe('.d.ts: decimal', () => {
  it('is a marked `string`, from the global type of @atscript/typescript/utils', async () => {
    const { dir, text } = await dts({
      'a.as': `
export interface Price {
  price: decimal
  score?: decimal
}
@db.table 'coffees'
export interface Coffee {
  @meta.id
  id: number
  price: decimal
}
`,
    })
    // (the d.ts writes `decimal` as is)
    expect(text['a.as']).toContain('  price: decimal\n')
    expect(text['a.as']).toContain('    "price": decimal\n')
    expect(
      check(dir, [
        "import type { Coffee, Price } from './a.as'",
        "import type { FlatOf, OwnPropsOf } from '@atscript/typescript/utils'",
        "import type { FilterExpr } from '@uniqu/core'",
        EQ,
        EXACT,
        "export const a: Eq<Price['price'], decimal> = true",
        "export const b: Eq<Price['score'], decimal | undefined> = true",
        "export const c: Eq<FlatOf<typeof Coffee>['price'], decimal> = true",
        // (the marker reaches every typing a query layer reads; a plain string has none)
        "export const xa: Exact<Price['price']> = true",
        "export const xb: Exact<Price['score']> = true",
        "export const xc: Exact<FlatOf<typeof Coffee>['price']> = true",
        "export const xd: Exact<OwnPropsOf<typeof Coffee>['price']> = true",
        'export const xs: Exact<string> = false',
        "export const ok: Price = { price: '12.50' }",
        // (a plain string assigns to a decimal; a decimal reads as a string)
        "declare const text: string, price: Price['price']",
        'export const fromText: Price = { price: text }',
        'export const asText: string = price',
        'export const len: number = price.length',
        `export const tpl: \`\${string} EUR\` = \`\${price} EUR\``,
        '// @ts-expect-error a decimal is its text',
        'export const num: Price = { price: 1 }',
        // (peer probe P02d: a wrong value in a decimal field's filter)
        "export const p02dOk: FilterExpr<OwnPropsOf<typeof Coffee>> = { price: { $gt: '10' } }",
        '// @ts-expect-error a decimal compares to text',
        'export const p02d: FilterExpr<OwnPropsOf<typeof Coffee>> = { price: { $gt: true } }',
      ])
    ).toEqual([])
  }, 60_000)

  it('is declared once in the built package, by utils.d.ts', () => {
    // (a second declaration — another entry's `.d.ts` inlining it — is a `Duplicate identifier`
    // error in a program loading both)
    const dist = path.resolve(__dirname, '../../dist')
    const declaring = readdirSync(dist).filter(
      f =>
        f.endsWith('.d.ts') && readFileSync(path.join(dist, f), 'utf8').includes('type decimal =')
    )
    expect(declaring).toEqual(['utils.d.ts'])
  })
})

describe('.d.ts: long', () => {
  // WHY: a long is its text in TS too — the global alias must ship and type fields and filters.
  it('is a marked `string`, from the global type of @atscript/typescript/utils', async () => {
    const { dir, text } = await dts({
      'a.as': `
export interface Counter {
  value: long
  peak?: long
  history: long[]
}
@db.table 'events'
export interface Event {
  @meta.id
  id: long
  seq: long
}
`,
    })
    // (the d.ts writes `long` as is)
    expect(text['a.as']).toContain('  value: long\n')
    expect(text['a.as']).toContain('    "seq": long\n')
    expect(
      check(dir, [
        "import type { Counter, Event } from './a.as'",
        "import type { FlatOf, OwnPropsOf, PrimaryKeyOf } from '@atscript/typescript/utils'",
        "import type { FilterExpr } from '@uniqu/core'",
        EQ,
        EXACT,
        "export const a: Eq<Counter['value'], long> = true",
        "export const b: Eq<Counter['peak'], long | undefined> = true",
        "export const c: Eq<Counter['history'], long[]> = true",
        "export const d: Eq<FlatOf<typeof Event>['seq'], long> = true",
        'export const e: Eq<PrimaryKeyOf<typeof Event>, long> = true',
        "export const xa: Exact<Counter['value']> = true",
        "export const xb: Exact<Counter['peak']> = true",
        "export const xc: Exact<Counter['history'][number]> = true",
        "export const xd: Exact<OwnPropsOf<typeof Event>['seq']> = true",
        'export const xe: Exact<PrimaryKeyOf<typeof Event>> = true',
        'export const xs: Exact<string> = false',
        "export const ok: Counter = { value: '9223372036854775807', history: [] }",
        "declare const id: string, seq: Event['seq']",
        'export const fromText: Counter = { value: id, history: [id] }',
        'export const len: number = seq.length',
        'export const big: bigint = BigInt(seq)',
        '// @ts-expect-error a long is its text',
        'export const num: Counter = { value: 1, history: [] }',
        "export const fOk: FilterExpr<OwnPropsOf<typeof Event>> = { seq: { $gt: '10' } }",
        '// @ts-expect-error a long compares to text',
        'export const f: FilterExpr<OwnPropsOf<typeof Event>> = { seq: { $gt: 10 } }',
      ])
    ).toEqual([])
  }, 60_000)

  it('is declared once in the built package, by utils.d.ts', () => {
    // (a second declaration — another entry's `.d.ts` inlining it — is a `Duplicate identifier`
    // error in a program loading both)
    const dist = path.resolve(__dirname, '../../dist')
    const declaring = readdirSync(dist).filter(
      f => f.endsWith('.d.ts') && readFileSync(path.join(dist, f), 'utf8').includes('type long =')
    )
    expect(declaring).toEqual(['utils.d.ts'])
  })
})

const tables = `
@db.table 'customers'
export interface Customer {
  @meta.id
  id: number
  name: string
}
@db.table 'orders'
export interface Order {
  @meta.id
  id: number
  @db.rel.FK
  customerId?: Customer.id
  @db.rel.to
  customer?: Customer
  @db.rel.from
  items: OrderItem[]
}
@db.table 'items'
export interface OrderItem {
  @meta.id
  id: number
  @db.rel.FK
  orderId: Order.id
  quantityKg: number
}
`

describe('.d.ts: __navProps', () => {
  it('maps each nav prop to its target class', async () => {
    const { dir, text } = await dts({ 'tables.as': tables })
    expect(block(text['tables.as'], 'Order', '__navProps')).toEqual([
      'customer?: typeof Customer',
      'items: (typeof OrderItem)[]',
    ])
    expect(
      check(dir, [
        "import type { Customer, Order, OrderItem } from './tables.as'",
        "import type { NavPropsOf, OwnPropsOf } from '@atscript/typescript/utils'",
        "import type { FilterExpr } from '@uniqu/core'",
        EQ,
        'type N = NavPropsOf<typeof Order>',
        "export const a: Eq<N['customer'], typeof Customer | undefined> = true",
        "export const b: Eq<N['items'], (typeof OrderItem)[]> = true",
        "export const c: Eq<N['items'][number]['__ownProps']['quantityKg'], number> = true",
        'type F = FilterExpr<OwnPropsOf<typeof Order>, N>',
        'export const ok: F = { items: { $some: { quantityKg: 5 } }, customer: { $none: {} } }',
        // (peer probe P20: a misspelled field in a relation filter)
        '// @ts-expect-error not a field of OrderItem',
        'export const p20: F = { items: { $some: { quantityKgg: 5 } } }',
        '// @ts-expect-error not a field of Customer',
        "export const to: F = { customer: { $some: { nmae: 'x' } } }",
      ])
    ).toEqual([])
  }, 60_000)

  it('an inherited nav prop whose table is not in scope: through import("./x.as")', async () => {
    const { dir, text } = await dts({
      'tables.as': tables,
      // (`OrderItem` is imported, but unused here: its import is not written)
      'views.as': `
import { Order, Customer, OrderItem } from './tables'

@db.view 'order_rows'
@db.view.for Order
export interface OrderRow extends Order {
  customerName?: Customer.name
}
`,
    })
    expect(text['views.as']).toContain('import { Order, Customer } from "./tables.as"')
    expect(block(text['views.as'], 'OrderRow', '__navProps')).toEqual([
      'customer?: typeof Customer',
      'items: (typeof import("./tables.as").OrderItem)[]',
    ])
    expect(
      check(dir, [
        "import type { OrderItem } from './tables.as'",
        "import type { OrderRow } from './views.as'",
        "import type { NavPropsOf } from '@atscript/typescript/utils'",
        EQ,
        "type I = NavPropsOf<typeof OrderRow>['items'][number]",
        'export const a: Eq<I, typeof OrderItem> = true',
        "export const b: Eq<I['__ownProps']['quantityKg'], number> = true",
      ])
    ).toEqual([])
  }, 60_000)

  it('from a third file, from another folder, past a local declaration of that name', async () => {
    const { dir, text } = await dts({
      'lines.as': `
@db.table 'lines'
export interface OrderLine {
  @meta.id
  id: number
  qty: number
}
`,
      'tables.as': `
import { OrderLine } from './lines'
@db.table 'orders'
export interface Order {
  @meta.id
  id: number
  @db.rel.from
  lines: OrderLine[]
}
`,
      'views/rows.as': `
import { Order } from '../tables'

export interface OrderLine {
  other: string
}

@db.view 'order_rows'
@db.view.for Order
export interface OrderRow extends Order {
  line?: OrderLine
}
`,
    })
    expect(block(text['views/rows.as'], 'OrderRow', '__navProps')).toEqual([
      'lines: (typeof import("../lines.as").OrderLine)[]',
    ])
    expect(
      check(dir, [
        "import type { OrderLine } from './lines.as'",
        "import type { OrderRow } from './views/rows.as'",
        "import type { NavPropsOf } from '@atscript/typescript/utils'",
        EQ,
        "export const a: Eq<NavPropsOf<typeof OrderRow>['lines'], (typeof OrderLine)[]> = true",
      ])
    ).toEqual([])
  }, 60_000)
})

describe('.d.ts: __write', () => {
  it('a @db.view.writable view names its table; other views and tables do not', async () => {
    const { dir, text } = await dts({
      'tables.as': `
@db.table 'coffees'
export interface Coffee {
  @meta.id
  id: number
  name: string
  price: decimal
}
`,
      'views.as': `
import { Coffee } from './tables'

@db.view 'coffee_rows'
@db.view.for Coffee
@db.view.writable
export interface CoffeeRow extends Coffee {
  @db.compute.host 'stock'
  soldKg?: number
}

@db.view 'coffee_list'
@db.view.for Coffee
export interface CoffeeList extends Coffee {
  note?: string
}
`,
    })
    // (the last lines of `CoffeeRow`, the class `WriteOf` below finds it on)
    expect(text['views.as']).toContain(
      [
        '  static __pk: number',
        '  ',
        '  /** Type-only: the table a write through this `@db.view.writable` view goes to. */',
        '  static __write: typeof Coffee',
        '}',
      ].join('\n')
    )
    expect(text['views.as'].match(/static __write/g)).toHaveLength(1)
    expect(text['tables.as']).not.toContain('__write')
    expect(
      check(dir, [
        "import type { Coffee } from './tables.as'",
        "import type { CoffeeList, CoffeeRow } from './views.as'",
        EQ,
        'type WriteOf<T> = T extends { __write: infer W } ? W : T',
        'export const a: Eq<WriteOf<typeof CoffeeRow>, typeof Coffee> = true',
        'export const b: Eq<WriteOf<typeof CoffeeList>, typeof CoffeeList> = true',
        'export const c: Eq<WriteOf<typeof Coffee>, typeof Coffee> = true',
        "export const d: Eq<WriteOf<typeof CoffeeRow>['__ownProps']['price'], string> = true",
        "// @ts-expect-error the view field is not the table's",
        "export const e: WriteOf<typeof CoffeeRow>['__ownProps']['soldKg'] = 1",
      ])
    ).toEqual([])
  }, 60_000)

  it('a table only the annotation names (its import not written): through import("./x.as")', async () => {
    // (without the DB plugin `@db.view.for Coffee` is not a reference: `Coffee`'s import is
    // unused, the view extends an intermediate parent)
    const { dir, text } = await dts({
      'tables.as': `
@db.table 'coffees'
export interface Coffee {
  @meta.id
  id: number
  price: decimal
}
`,
      'base.as': `
import { Coffee } from './tables'
export interface CoffeeBase extends Coffee {
  @db.ignore
  extra?: string
}
`,
      'views.as': `
import { Coffee } from './tables'
import { CoffeeBase } from './base'

@db.view 'coffee_rows'
@db.view.for Coffee
@db.view.writable
export interface CoffeeRow extends CoffeeBase {
  @db.compute.host 'price'
  soldKg?: number
}
`,
    })
    expect(text['views.as']).not.toContain('from "./tables.as"')
    expect(text['views.as']).toContain('  static __write: typeof import("./tables.as").Coffee\n')
    expect(
      check(dir, [
        "import type { Coffee } from './tables.as'",
        "import type { CoffeeRow } from './views.as'",
        EQ,
        'type WriteOf<T> = T extends { __write: infer W } ? W : T',
        'export const a: Eq<WriteOf<typeof CoffeeRow>, typeof Coffee> = true',
      ])
    ).toEqual([])
  }, 60_000)
})

/** `views.as`: view `Row` extending `parents`, importing `imported`, declaring `local`. */
function views(parents: string, imported = parents, local = ''): string {
  return `
import { ${imported} } from './tables'
${local}
@db.view 'rows'
@db.view.for ${parents.split(',')[0]}
export interface Row extends ${parents} {
  x?: string
}
`
}

describe('.d.ts: names an inherited prop brings from another file', () => {
  const tables = `
export type Status = 'new' | 'done'
export type Tags = string[]
export interface Meta {
  labels: string[]
}
@db.table 'orders'
export interface Order {
  @meta.id
  id: number
}
@db.table 'tagged_orders'
export interface TaggedOrder {
  @meta.id
  id: number
  tags: Tags
}
export interface Labeled {
  labels: Meta.labels
}
export interface Noted {
  note: Status
}
`
  const use = (...lines: string[]) => [
    "import type { Row } from './views.as'",
    "import type { FlatOf, OwnPropsOf } from '@atscript/typescript/utils'",
    EQ,
    ...lines,
  ]

  it('an array alias in __flat / __ownProps', async () => {
    const { dir, text } = await dts({ 'tables.as': tables, 'views.as': views('TaggedOrder') })
    expect(
      check(
        dir,
        use(
          "export const a: Eq<FlatOf<typeof Row>['tags'], string[]> = true",
          "export const b: Eq<OwnPropsOf<typeof Row>['tags'], string[]> = true",
          '// @ts-expect-error a tag is text',
          "export const c: FlatOf<typeof Row>['tags'] = [1]"
        )
      )
    ).toEqual([])
    expect(block(text['views.as'], 'Row')).toContain('tags: import("./tables.as").Tags')
    expect(block(text['views.as'], 'Row', '__ownProps')).toContain(
      'tags: import("./tables.as").Tags'
    )
  }, 60_000)

  it('a ref chain (an instance prop and its __flat path)', async () => {
    const { dir, text } = await dts({ 'tables.as': tables, 'views.as': views('Order, Labeled') })
    expect(
      check(
        dir,
        use(
          "export const a: Eq<Row['labels'], string[]> = true",
          "export const b: Eq<FlatOf<typeof Row>['labels'], string[]> = true",
          '// @ts-expect-error a label is text',
          "export const c: Row['labels'] = [1]",
          '// @ts-expect-error a label is text',
          "export const d: FlatOf<typeof Row>['labels'] = [1]"
        )
      )
    ).toEqual([])
    const chain = 'TAtscriptField<import("./tables.as").Meta, "labels">'
    expect(text['views.as']).toContain(`  labels: ${chain}\n`)
    expect(block(text['views.as'], 'Row')).toContain(`labels: ${chain}`)
  }, 60_000)

  it("a prop of the second parent (the first parent's come through `extends`)", async () => {
    const { dir, text } = await dts({ 'tables.as': tables, 'views.as': views('Order, Noted') })
    expect(
      check(
        dir,
        use(
          "export const a: Eq<Row['note'], 'new' | 'done'> = true",
          '// @ts-expect-error not a status',
          "export const b: Row['note'] = 'other'"
        )
      )
    ).toEqual([])
    expect(text['views.as']).toContain('  note: import("./tables.as").Status\n')
  }, 60_000)

  it('past a local declaration of that name', async () => {
    const { dir, text } = await dts({
      'tables.as': tables,
      'views.as': views('Order, Noted', 'Order, Noted', 'export type Status = number'),
    })
    expect(
      check(
        dir,
        use(
          "export const a: Eq<Row['note'], 'new' | 'done'> = true",
          '// @ts-expect-error not the local Status (a number)',
          "export const b: Row['note'] = 1"
        )
      )
    ).toEqual([])
    expect(text['views.as']).toContain('  note: import("./tables.as").Status\n')
  }, 60_000)

  it('imported, but unused here (its import is not written)', async () => {
    const { dir, text } = await dts({
      'tables.as': tables,
      'views.as': views('Order, Noted', 'Order, Noted, Status'),
    })
    expect(
      check(
        dir,
        use(
          "export const a: Eq<Row['note'], 'new' | 'done'> = true",
          '// @ts-expect-error not a status',
          "export const b: Row['note'] = 'other'"
        )
      )
    ).toEqual([])
    expect(text['views.as']).toContain('import { Order, Noted } from "./tables.as"')
    expect(text['views.as']).toContain('  note: import("./tables.as").Status\n')
  }, 60_000)
})

/** Builds `files` under `rootDir`: the generated files of each format, by `.as` path. */
async function generate(rootDir: string, files: string[], formats: string[]) {
  const repo = await build({
    rootDir,
    entries: files,
    plugins: [tsPlugin()],
    unknownAnnotation: 'allow',
  })
  const diagnostics = await repo.diagnostics()
  const errors = [...diagnostics.values()].flat().filter(m => m.severity === 1)
  expect(errors.map(m => m.message)).toEqual([])
  const out: Record<string, Record<string, string>> = {}
  for (const format of formats) {
    out[format] = {}
    for (const o of await repo.generate({ format })) {
      if (o.fileName !== 'atscript.d.ts') {
        const target = o.target ?? path.join(rootDir, o.fileName)
        out[format][path.relative(rootDir, target).replace(/\.(d\.ts|js)$/, '')] = o.content
      }
    }
  }
  return out
}

describe("a package's `.as`: reached by its bare specifier", () => {
  /*
   * A workspace package (`models/`: `atscript` → `src/*.as`, `types` → `dist/*.as.d.ts`) linked
   * into the app's `node_modules` (`app/node_modules/@acme/models` → `models/`): its documents'
   * ids are their real paths, never in the app — a path to one is not what the app imports.
   */
  const models = `
@db.table 'orders'
export interface Order {
  @meta.id
  id: number
  @db.rel.from
  items: OrderItem[]
}
@db.table 'items'
export interface OrderItem {
  @meta.id
  id: number
  @db.rel.FK
  orderId: Order.id
  qty: number
}
export interface Extra {
  items: OrderItem[]
}
`
  const app = {
    'views.as': `
import { Order } from '@acme/models/tables'

@db.view 'order_rows'
@db.view.for Order
export interface OrderRow extends Order {
  note?: string
}
`,
    'rows.as': `
import { Order, Extra } from '@acme/models/tables'
export type Row = Order & Extra
`,
    // (not importing the package itself: through the import of `rows.as`)
    'more.as': `
import { Row } from './rows'
export type MoreRow = Row & { more?: string }
`,
  }

  it('in the .d.ts (`import("@acme/models/tables.as")`) and the JS modules', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dts-pkg-'))
    dirs.push(dir)
    const pkg = path.join(dir, 'models')
    mkdirSync(path.join(pkg, 'src'), { recursive: true })
    mkdirSync(path.join(pkg, 'dist'))
    writeFileSync(
      path.join(pkg, 'package.json'),
      JSON.stringify({
        name: '@acme/models',
        type: 'module',
        exports: {
          './*.as': {
            atscript: './src/*.as',
            types: './dist/*.as.d.ts',
            import: './dist/*.as.mjs',
          },
        },
      })
    )
    writeFileSync(path.join(pkg, 'src/tables.as'), models)
    const built = await generate(pkg, ['src/tables.as'], ['dts'])
    writeFileSync(path.join(pkg, 'dist/tables.as.d.ts'), built.dts['src/tables.as'])
    const appDir = path.join(dir, 'app')
    mkdirSync(path.join(appDir, 'node_modules/@acme'), { recursive: true })
    symlinkSync(pkg, path.join(appDir, 'node_modules/@acme/models'), 'junction')
    for (const [name, source] of Object.entries(app)) {
      writeFileSync(path.join(appDir, name), source)
    }
    const out = await generate(appDir, Object.keys(app), ['dts', 'js'])
    for (const [name, text] of Object.entries(out.dts)) {
      writeFileSync(path.join(appDir, `${name}.d.ts`), text)
    }

    expect(block(out.dts['views.as'], 'OrderRow', '__navProps')).toEqual([
      'items: (typeof import("@acme/models/tables.as").OrderItem)[]',
    ])
    // (the JS module imports the classes it reads, the package's own included, by the specifier)
    expect(out.js['rows.as']).toContain('import { OrderItem } from "@acme/models/tables.as"\n')
    expect(out.js['more.as']).toMatch(/^import \{ [^}]+ \} from "@acme\/models\/tables\.as"$/m)
    for (const text of [...Object.values(out.dts), ...Object.values(out.js)]) {
      expect(text).not.toMatch(/models\/src|node_modules/)
    }
    expect(
      check(appDir, [
        "import type { OrderItem } from '@acme/models/tables.as'",
        "import type { OrderRow } from './views.as'",
        "import type { NavPropsOf } from '@atscript/typescript/utils'",
        EQ,
        "type I = NavPropsOf<typeof OrderRow>['items'][number]",
        'export const a: Eq<I, typeof OrderItem> = true',
        "export const b: Eq<I['__ownProps']['qty'], number> = true",
      ])
    ).toEqual([])
  }, 60_000)
})
