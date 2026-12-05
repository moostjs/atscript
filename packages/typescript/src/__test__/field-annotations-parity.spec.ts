import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import {
  build,
  isArray,
  isGroup,
  isInterface,
  isStructure,
  isType,
  type AtscriptDoc,
  type SemanticNode,
} from '@atscript/core'
import { afterAll, describe, expect, it } from 'vitest'

import { JsNextRenderer } from '../codegen'
import { Realm, type TRealmModule } from '../codegen/realm'
import { tsPlugin } from '../plugin'
import type { TAtscriptAnnotatedType, TAtscriptTypeDef } from '../runtime/annotated-type'

/*
 * Parity: the annotations core gives a field (`doc.fieldAnnotations(prop)`: its own, its type's,
 * and the entries of every mutating block writing into it) are the metadata of the field's node
 * at runtime (the realm, built from the generated modules): the same keys and values — for every
 * field of every declaration, at the field's own position.
 */

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

const OPTS = { jsonSchema: false as const }

/** `node` with parentheses looked through. */
function unparenthesized(node: SemanticNode | undefined): SemanticNode | undefined {
  let n = node
  while (isGroup(n) && !n.op && !isStructure(n) && n.unwrap().length === 1) {
    n = n.unwrap()[0]
  }
  return n
}

/**
 * Each prop written in `def` (nested structures, arrays, unions, merge operands) with its runtime
 * node in `rt`. A merge operand's prop: only where it is the merged field (no other operand has
 * it) — a field several operands declare is the merge's node (out of `fieldAnnotations`' scope).
 */
function* fields(
  at: { doc: AtscriptDoc; path: string; merged?: SemanticNode },
  def: SemanticNode | undefined,
  rt: TAtscriptTypeDef | undefined
): Generator<[string, SemanticNode, TAtscriptAnnotatedType]> {
  const { doc, merged } = at
  const node = unparenthesized(def)
  if (!node || !rt) {
    return
  }
  if (isStructure(node) && rt.kind === 'object') {
    for (const [name, prop] of node.props) {
      const n = rt.props.get(name)
      if (n && (!merged || (isStructure(merged) && merged.props.get(name) === prop))) {
        yield [`${at.path}.${name}`, prop, n]
        yield* fields({ doc, path: `${at.path}.${name}` }, prop.getDefinition(), n.type)
      }
    }
  } else if (isArray(node) && rt.kind === 'array') {
    yield* fields({ doc, path: `${at.path}[]` }, node.getDefinition(), rt.of.type)
  } else if (isGroup(node) && node.op === '|' && rt.kind === 'union') {
    // (the runtime union lists the written items in order)
    const items = node.unwrap()
    if (items.length === rt.items.length) {
      for (let i = 0; i < items.length; i++) {
        yield* fields({ doc, path: `${at.path}|${i}` }, items[i], rt.items[i].type)
      }
    }
  } else if (isGroup(node) && node.op === '&') {
    const into = doc.mergeIntersection(node)
    for (const item of node.unwrap()) {
      yield* fields({ doc, path: `${at.path}&`, merged: into }, item, rt)
    }
  }
}

/** Builds `files` (all entries) and loads their generated modules: the documents and the realm. */
async function load(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-field-parity-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), content)
  }
  const names = Object.keys(files)
  const repo = await build({ rootDir: dir, entries: names, plugins: [tsPlugin(OPTS)] })
  const docs = names.map(f => repo.getDoc(`file://${path.join(dir, f)}`)!)
  const modules = new Map<AtscriptDoc, TRealmModule>()
  for (const d of docs) {
    modules.set(d, new JsNextRenderer(d, OPTS, 'none').renderModule())
  }
  return { docs, realm: new Realm(modules).load() }
}

/** Per field of every exported declaration: core's annotations and its runtime node's metadata. */
function fieldsOf({ docs, realm }: Awaited<ReturnType<typeof load>>) {
  const out: Record<string, { core: Record<string, unknown>; runtime: Record<string, unknown> }> =
    {}
  for (const doc of docs) {
    for (const node of doc.nodes) {
      if (!node.id || doc.exports.get(node.id) !== node || !(isInterface(node) || isType(node))) {
        continue
      }
      const cls = realm.classOf(doc, node.id) as TAtscriptAnnotatedType | undefined
      const at = (where: string, field: SemanticNode, n: TAtscriptAnnotatedType) => {
        const core: Record<string, unknown> = {}
        for (const a of doc.fieldAnnotations(field) ?? []) {
          const value = a.args.length === 0 ? true : a.args.map(t => t.text).join(',')
          core[a.name] = core[a.name] === undefined ? value : [core[a.name], value].flat()
        }
        out[`${path.basename(doc.id)}:${where}`] = { core, runtime: Object.fromEntries(n.metadata) }
      }
      if (cls) {
        // (the declaration: its type-level annotations, its blocks' included)
        at(`${node.id} (declaration)`, node, cls)
      }
      for (const [where, prop, n] of fields(
        { doc, path: node.id },
        node.getDefinition(),
        cls?.type
      )) {
        at(where, prop, n)
      }
    }
  }
  return out
}

const both = async (files: Record<string, string>) => fieldsOf(await load(files))

/** A runtime value as core's text of its arguments (`{ pattern, flags }` → `pattern,flags`). */
function asText(v: unknown): unknown {
  if (v && typeof v === 'object') {
    return Object.values(v)
      .filter(x => x !== undefined)
      .map(String)
      .join(',')
  }
  return v
}

/**
 * The keys of each side and the values (as text; a list's as a set: core lists `append` values by
 * priority, its own first, the runtime lowest first).
 */
function compare(r: ReturnType<typeof fieldsOf>): string[] {
  const out: string[] = []
  for (const [name, { core, runtime }] of Object.entries(r)) {
    const ck = Object.keys(core).sort().join(',')
    const rk = Object.keys(runtime).sort().join(',')
    if (ck !== rk) {
      out.push(`${name}: keys core [${ck}] runtime [${rk}]`)
      continue
    }
    for (const k of Object.keys(core)) {
      const v = runtime[k]
      // (a flag: `true`, or a value of no arguments — its message unset)
      const flag = core[k] === true && (v === true || asText(v) === '')
      if (!Array.isArray(v) && !flag && String(core[k]) !== String(asText(v))) {
        out.push(`${name}.${k}: core ${String(core[k])} runtime ${String(asText(v))}`)
      }
      if (Array.isArray(v)) {
        const c = JSON.stringify([core[k]].flat().map(String).sort())
        const rt = JSON.stringify(v.map(asText).map(String).sort())
        if (c !== rt) {
          out.push(`${name}.${k}: core ${c} runtime ${rt}`)
        }
      }
    }
  }
  return out
}

describe('field annotations: core = the runtime node', () => {
  it('blocks on the field, nested fields, other modules, plain aliases, resets', async () => {
    const r = await both({
      'office.as': `@meta.label 'Code'
@expect.pattern '^[A-Z]'
export type Code = string
type Email = string.email
export interface Office {
  @meta.label 'City'
  city?: string
  cityName?: string
  code: Code
  @meta.label 'Mail'
  mail: Email
  address?: {
    @meta.label 'Street'
    street: string
  } | null
  phones: {
    number: string
  }[]
  kind: { a: string } | { a: number; b: string }
}
export type Plain = {
  x: string
}
export interface Node {
  name: string
  children: Node[]
}
export type Extended = Plain & {
  @meta.label 'Extra'
  extra?: string
}
annotate Extended {
  @meta.readonly
  extra
}
annotate Office {
  @meta.readonly
  @meta.label 'Own module'
  city
  @meta.description 'From block'
  @expect.pattern 'Z$'
  code
  @annotate.reset 'meta.label'
  @annotate.reset 'expect.pattern'
  mail
  @meta.readonly
  address.street
  @meta.label 'Phone'
  phones.number
  @meta.readonly
  kind.a
}
annotate Plain {
  @meta.readonly
  x
}
annotate Node {
  @meta.readonly
  children.name
}
`,
      'ui.as': `import { Office } from './office'
export type OfficeRow = Office
annotate OfficeRow {
  @meta.label 'From UI'
  city
}
@meta.description 'Holder'
export interface Holder {
  @meta.label 'Own'
  cityRef: Office.city
}
annotate Holder {
  @meta.description 'Ref block'
  cityRef
}
`,
    })
    // WHY: the walk reaches the fields the blocks write into (a check of the spec itself)
    expect(r['office.as:Office.city'].runtime).toEqual({
      'meta.label': 'From UI',
      'meta.readonly': true,
    })
    // (a merge operand's own field, the merged field: walked)
    expect(r['office.as:Extended&.extra'].runtime).toEqual({
      'meta.label': 'Extra',
      'meta.readonly': true,
    })
    expect(Object.keys(r).length).toBeGreaterThan(15)
    // WHY: the field's annotations core reports — what plugin checks read — are what its runtime
    // metadata holds: the same blocks (any module's, on a plain alias, through `| null`, an
    // array, a union branch, a recursive reference), in the same order, with resets applied.
    expect(compare(r)).toEqual([])
  })

  it("an extending type's, a copy's, a holder's blocks stay off the declared field", async () => {
    const r = await both({
      'office.as': `export interface Office {
  @meta.label 'City'
  city: string
}
export interface Branch extends Office {
  manager: string
}
annotate Branch {
  @meta.readonly
  city
}
export annotate Office as OfficeCopy {
  @meta.description 'Copy'
  city
}
annotate OfficeCopy {
  @meta.readonly
  city
}
annotate Office {
  @meta.description 'Office'
  city
}
export interface Holder {
  office: Office
}
annotate Holder {
  @meta.readonly
  office.city
}
`,
    })
    // WHY: they write their own nodes; core must not report them on Office.city, nor miss
    // Office's own block.
    expect(r['office.as:Office.city'].runtime).toEqual({
      'meta.label': 'City',
      'meta.description': 'Office',
    })
    expect(compare(r)).toEqual([])
  })

  it('every field of the codegen fixtures', async () => {
    const root = path.join(__dirname, 'fixtures')
    // (every directory holding `.as` files is one build; a top-level file is one on its own)
    const sets: Array<[string, Record<string, string>]> = []
    const collect = (dir: string, name: string) => {
      const entries = readdirSync(dir)
      const files = entries.filter(f => f.endsWith('.as'))
      if (name && files.length > 0) {
        sets.push([
          name,
          Object.fromEntries(files.map(f => [f, readFileSync(path.join(dir, f), 'utf8')])),
        ])
      } else {
        for (const f of files) {
          sets.push([f, { [f]: readFileSync(path.join(dir, f), 'utf8') }])
        }
      }
      for (const sub of entries) {
        if (statSync(path.join(dir, sub)).isDirectory()) {
          collect(path.join(dir, sub), name ? `${name}/${sub}` : sub)
        }
      }
    }
    collect(root, '')
    const diffs: string[] = []
    const skipped: string[] = []
    let n = 0
    for (const [name, files] of sets) {
      let loaded: Awaited<ReturnType<typeof load>>
      try {
        loaded = await load(files)
      } catch {
        // (a fixture with error diagnostics is not generated: MODEL §12 Q8)
        skipped.push(name)
        continue
      }
      // (outside the `try`: an exception of `fieldAnnotations` fails the spec)
      const r = fieldsOf(loaded)
      n += Object.keys(r).length
      diffs.push(...compare(r).map(d => `${name}/${d}`))
    }
    // WHY: the shapes the generator is tested on (blocks across modules, merges, copies, type
    // paths) — core's field annotations hold for each of their fields, not just hand-picked ones.
    expect(n).toBeGreaterThan(1000)
    expect(diffs).toEqual([])
    // WHY: only the three fixtures with error diagnostics (an alias reaching itself, a union in a
    // recursive merge, a type operand of its own merge) are left out — generation refuses them; a
    // fixture failing to load for another reason would hide its fields
    expect(skipped.sort()).toEqual([
      'merge-size/merge-order-e767c3d0a8',
      'merge-size/r22-ru1',
      'self-operand',
    ])
  })
})
