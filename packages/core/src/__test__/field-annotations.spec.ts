import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { build } from '../build'
import type { TAtscriptDocConfig } from '../document'
import { AtscriptDoc, recordDocumentReads } from '../document'
import { flatDefinitions } from '../flatten'
import type {
  SemanticInterfaceNode,
  SemanticStructureNode,
  TAnnotationTokens,
} from '../parser/nodes'
import { isAnnotate, SemanticPropNode } from '../parser/nodes'
import { PluginManager } from '../plugin/plugin-manager'
import { StructureModel } from '../structure'

/*
 * `doc.fieldAnnotations(field)`: a field's annotations as its runtime metadata reads them, the
 * mutating `annotate` blocks writing into it included (`evalAnnotationsForNode` leaves them out).
 */

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Builds `files` (all entries): the documents by file name, and the error messages. */
async function buildTree(files: Record<string, string>) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'atscript-field-anns-')))
  dirs.push(root)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(root, name), content)
  }
  const repo = await build({ rootDir: root, entries: Object.keys(files) })
  const doc = (name: string) => repo.getDoc(`file://${path.join(root, name)}`)!
  const diagnostics = await repo.diagnostics()
  const errors = [...diagnostics.values()].flat().filter(m => m.severity === 1)
  return { doc, errors: errors.map(m => m.message) }
}

const text = (anns: TAnnotationTokens[] | undefined) =>
  (anns ?? []).map(a => [a.name, ...a.args.map(t => t.text)].join(' '))

/** The prop of interface `decl` (of `doc`) at dot path `at`. */
const propAt = (doc: AtscriptDoc, decl: string, at: string) =>
  flatDefinitions(doc, doc.getDeclarationOwnerNode(decl)!.node as SemanticInterfaceNode)(at)[0].prop

/** `fieldAnnotations` of `decl`'s field at dot path `at`, as text. */
const fieldAt = (doc: AtscriptDoc, decl: string, at: string, opts?: { type?: boolean }) =>
  text(doc.fieldAnnotations(propAt(doc, decl, at), opts))

const OFFICE = `export interface City {
  code: string
  name: string
}
export interface Office {
  @meta.label 'City'
  city?: string
  cityName?: string
  address?: {
    street: string
  } | null
  phones: {
    number: string
  }[]
}
`

describe('fieldAnnotations: the blocks writing into the field', () => {
  it("has a mutating block's entry, which evalAnnotationsForNode leaves out", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}annotate Office {
  @meta.readonly
  city
}
`,
    })
    expect(errors).toEqual([])
    const d = doc('office.as')
    const city = propAt(d, 'Office', 'city')
    // WHY: a check reading `@meta.readonly` off a field must see it when a separate
    // `annotate Office { … }` block adds it — the runtime metadata has it.
    expect(text(d.fieldAnnotations(city))).toEqual(['meta.label City', 'meta.readonly'])
    // WHY: the gap this helper closes — the field's evaluated set has no block entries.
    expect(text(d.evalAnnotationsForNode(city, city.annotations, true))).toEqual([
      'meta.label City',
    ])
  })

  it('has the entries naming a nested field: through `| null`, an array', async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}annotate Office {
  @meta.readonly
  address.street
  @meta.label 'Phone'
  phones.number
}
`,
    })
    expect(errors).toEqual([])
    // WHY: an entry names a nested field by its prop path, through a nullable inline structure
    // and an array (`phones.number` is every element's `number`).
    expect(fieldAt(doc('office.as'), 'Office', 'address.street')).toEqual(['meta.readonly'])
    expect(fieldAt(doc('office.as'), 'Office', 'phones.number')).toEqual(['meta.label Phone'])
  })

  it("has another document's blocks, on a plain alias too, in block order", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}annotate Office {
  @meta.description 'own module'
  @meta.label 'Own module'
  city
}
`,
      'ui.as': `import { Office } from './office'
export type OfficeRow = Office
annotate OfficeRow {
  @meta.label 'From UI'
  @meta.readonly
  city
}
`,
    })
    expect(errors).toEqual([])
    // WHY: a block in an importing document writes into the declaration it imports (its import
    // component loads with it), a block on a plain alias writes into the aliased declaration,
    // and a later block (deeper import, then module id, then source order) wins — as at runtime.
    expect(fieldAt(doc('office.as'), 'Office', 'city')).toEqual([
      'meta.description own module',
      'meta.label From UI',
      'meta.readonly',
    ])
  })

  it("keeps the type's annotations under the field's own, under the blocks'", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `@meta.label 'Code'
@meta.description 'A code'
@expect.pattern '^[A-Z]'
type Code = string
export interface Office {
  @meta.label 'Office code'
  @expect.pattern '^O'
  code: Code
}
annotate Office {
  @meta.description 'From block'
  @expect.pattern 'Z$'
  code
}
`,
    })
    expect(errors).toEqual([])
    const d = doc('office.as')
    // WHY: one precedence, the runtime's: the type's annotations, the field's own over them (the
    // label), a block's over both (the description) — an `append` annotation
    // (`@expect.pattern`) collects all three.
    expect(fieldAt(d, 'Office', 'code').sort()).toEqual([
      'expect.pattern Z$',
      'expect.pattern ^O',
      'expect.pattern ^[A-Z]',
      'meta.description From block',
      'meta.label Office code',
    ])
    // WHY: `{ type: false }` is for a check whose rule counts only what the field is given itself
    // (written on it, or by a mutating block): the type's `^[A-Z]` is left out, the blocks'
    // entries still apply.
    expect(fieldAt(d, 'Office', 'code', { type: false }).sort()).toEqual([
      'expect.pattern Z$',
      'expect.pattern ^O',
      'meta.description From block',
      'meta.label Office code',
    ])
  })

  it('`{ type: false }` leaves out what a chain field gets from the field it names', async () => {
    const { doc, errors } = await buildTree({
      'office.as': `export interface Office {
  @meta.label 'Office code'
  @expect.pattern '^O'
  code: string
}
export interface Visit {
  @meta.description 'Visited office'
  v?: Office.code
}
annotate Visit {
  @meta.label 'From block'
  v
}
`,
    })
    expect(errors).toEqual([])
    const d = doc('office.as')
    // WHY: `Office.code`'s annotations reach `v` through the chain, not as its own: left out,
    // while the field's own and its block's stay.
    expect(fieldAt(d, 'Visit', 'v', { type: false })).toEqual([
      'meta.description Visited office',
      'meta.label From block',
    ])
    expect(fieldAt(d, 'Visit', 'v')).toContain('expect.pattern ^O')
  })

  it("applies a block's `@annotate.reset`", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `type Email = string.email
export interface Office {
  @meta.label 'Mail'
  mail: Email
}
annotate Office {
  @annotate.reset 'meta.label'
  @annotate.reset 'expect.pattern'
  mail
}
`,
    })
    expect(errors).toEqual([])
    // WHY: a reset drops the field's own annotation and the one its type gives it, like the
    // runtime's (the reset itself is no annotation of the field).
    expect(fieldAt(doc('office.as'), 'Office', 'mail')).toEqual([])
  })

  it('has an entry reaching the field through a recursive reference, as the model lands it', async () => {
    const { doc, errors } = await buildTree({
      'tree.as': `export interface Node {
  name: string
  children: Node[]
}
annotate Node {
  @meta.readonly
  children.name
}
`,
    })
    expect(errors).toEqual([])
    // WHY: `children.name` reaches Node again: the entry lands on Node's own `name` node (the
    // structure model's normalization, the runtime's) — not matched by its written path.
    expect(fieldAt(doc('tree.as'), 'Node', 'name')).toEqual(['meta.readonly'])
  })

  it("leaves out the blocks writing other nodes: an extending type's, a copy's, a holder's", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}export interface Branch extends Office {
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
export interface Holder {
  office: Office
}
annotate Holder {
  @meta.readonly
  office.city
}
`,
    })
    expect(errors).toEqual([])
    // WHY: those blocks write their own nodes (a shell of Office's field, the copy's field), not
    // Office.city's — at runtime Office.city has none of them.
    expect(fieldAt(doc('office.as'), 'Office', 'city')).toEqual(['meta.label City'])
  })

  it("a declaration: its type-level annotations with its blocks'", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}@meta.label 'Office'
annotate Office {}
`,
    })
    expect(errors).toEqual([])
    const d = doc('office.as')
    // WHY: one helper for any node a check reads: a declaration's blocks give it type-level
    // annotations (`declarationAnnotations`), which its own `annotations` lack.
    expect(text(d.fieldAnnotations(d.getDeclarationOwnerNode('Office')!.node!))).toEqual([
      'meta.label Office',
    ])
  })
})

describe('fieldAnnotations: what stands for a node', () => {
  it("an entry of a mutating block: the field it lands on, else the entry's own", async () => {
    const { doc, errors } = await buildTree({
      'office.as': `${OFFICE}export interface Holder {
  office: Office
}
`,
      'ui.as': `import { Office, Holder } from './office'
annotate Office {
  @meta.readonly
  city
}
annotate Holder {
  @meta.description 'Held'
  office.city
}
`,
    })
    expect(errors).toEqual([])
    const ui = doc('ui.as')
    const [office, holder] = ui.nodes.filter(isAnnotate).map(b => b.entries[0])
    // WHY: a plugin hook for an annotation written in a block gets the entry, not the prop: the
    // entry stands for the field it lands on — its own annotations included, not the entry's only
    expect(text(ui.fieldAnnotations(office))).toEqual(['meta.label City', 'meta.readonly'])
    // WHY: an entry writing another node (Holder's own copy of Office.city) is no declared field:
    // its own annotations, not Office.city's
    expect(text(ui.fieldAnnotations(holder))).toEqual(['meta.description Held'])
    // WHY: any document of the build may be asked — the entry is resolved in its own document
    expect(text(doc('office.as').fieldAnnotations(office))).toEqual([
      'meta.label City',
      'meta.readonly',
    ])
  })

  it('`{ type: false }` on an entry: the field it lands on, without its type layer', async () => {
    const { doc, errors } = await buildTree({
      'office.as': `@expect.pattern '^[A-Z]'
type Code = string
export interface Office {
  @meta.label 'Office code'
  code: Code
}
annotate Office {
  @meta.description 'From block'
  code
}
`,
    })
    expect(errors).toEqual([])
    const d = doc('office.as')
    const [entry] = d.nodes.filter(isAnnotate).map(b => b.entries[0])
    // WHY: a `validate` hook for an annotation written in a block gets the entry: it stands for
    // the field in the variant asked — the type's `^[A-Z]` stays out
    expect(text(d.fieldAnnotations(entry, { type: false }))).toEqual([
      'meta.label Office code',
      'meta.description From block',
    ])
    expect(text(d.fieldAnnotations(entry))).toContain('expect.pattern ^[A-Z]')
  })

  it('a bare plain alias is its target; an annotated one is a node of its own', async () => {
    const { doc, errors } = await buildTree({
      'a.as': `@meta.readonly
export type TA = {
  x?: string
}
export type R = TA
@meta.label 'Q'
export type Q = TA
`,
    })
    expect(errors).toEqual([])
    const d = doc('a.as')
    const decl = (name: string, opts?: { type?: boolean }) =>
      text(d.fieldAnnotations(d.getDeclarationOwnerNode(name)!.node!, opts))
    // WHY: `type R = TA` is TA at runtime (the same class): it has TA's `@meta.readonly`, which a
    // reference to TA does not pass (`passedWhenReferred: false`)
    expect(decl('R')).toEqual(['meta.readonly'])
    // WHY: an alias with annotations of its own is a node over TA, reading it as a reference
    expect(decl('Q')).toEqual(['meta.label Q'])
    // WHY: `{ type: false }` still resolves a bare plain alias to its target first
    expect(decl('R', { type: false })).toEqual(['meta.readonly'])
  })
})

/** The documents read by `from.fieldAnnotations(node)` (see `recordDocumentReads`). */
function read(from: AtscriptDoc, node: Parameters<AtscriptDoc['fieldAnnotations']>[0]): string[] {
  const recording = recordDocumentReads()
  from.fieldAnnotations(node)
  return [...recording.stop()].map(d => d.id)
}

describe('fieldAnnotations: documents read', () => {
  let config: TAtscriptDocConfig

  beforeAll(async () => {
    config = await new PluginManager({}).getDocConfig()
  })

  it('records the documents that write, or may write, into what it reads', () => {
    const doc = (id: string, source: string, imports: AtscriptDoc[] = []) => {
      const d = new AtscriptDoc(`file:///proj/${id}.as`, config)
      d.update(source)
      d.updateDependencies(imports)
      return d
    }
    const model = doc('office', OFFICE)
    const holder = doc(
      'holder',
      `import { Office } from './office'\nexport interface H {\n  d: Office.city\n}\n`,
      [model]
    )
    doc(
      'ui',
      `import { Office } from './office'\n@meta.label 'O'\nannotate Office {\n  @meta.readonly\n  city\n}\n`,
      [model]
    )
    doc('later', `import { Office } from './office'\nexport type Row = Office\n`, [model])
    const writers = ['file:///proj/ui.as', 'file:///proj/later.as']
    // WHY: what a build derives from office.as (a plugin check reading a field) depends on the
    // blocks of ui.as, which office.as does not import — and on later.as, which has no block yet
    // but may get one: watch-mode consumers re-render office.as when either changes only if the
    // read is recorded
    expect(read(model, propAt(model, 'Office', 'city'))).toEqual(expect.arrayContaining(writers))
    expect(read(model, propAt(model, 'Office', 'cityName'))).toEqual(
      expect.arrayContaining(writers)
    )
    expect(read(model, model.getDeclarationOwnerNode('Office')!.node!)).toEqual(
      expect.arrayContaining(writers)
    )
    // WHY: a field typed by a chain (`d: Office.city`, in holder.as) reads the blocks on the
    // field it names, those written later too
    const h = holder.getDeclarationOwnerNode('H')!.node as SemanticInterfaceNode
    const d = (h.getDefinition() as SemanticStructureNode).props.get('d')!
    expect(read(holder, d)).toEqual(expect.arrayContaining(writers))
  })
})

describe('fieldAnnotations: cached per documents epoch', () => {
  let config: TAtscriptDocConfig

  beforeAll(async () => {
    config = await new PluginManager({}).getDocConfig()
  })

  it.each([{}, { type: false }])(
    "is the same array until a document changes, then sees the change of a block's document (%o)",
    opts => {
      const model = new AtscriptDoc('file:///proj/office.as', config)
      model.update(OFFICE)
      const ui = new AtscriptDoc('file:///proj/ui.as', config)
      ui.update(
        `import { Office } from './office'\nannotate Office {\n  @meta.readonly\n  city\n}\n`
      )
      ui.updateDependencies([model])
      const city = propAt(model, 'Office', 'city')
      const first = model.fieldAnnotations(city, opts)
      expect(text(first)).toEqual(['meta.label City', 'meta.readonly'])
      // WHY: plugin checks read it once per annotation they validate (LSP diagnostics run every
      // check on every edit): computed once per documents epoch, each variant in its own cache.
      expect(ui.fieldAnnotations(city, opts)).toBe(first)
      ui.update(
        `import { Office } from './office'\nannotate Office {\n  @meta.label 'Town'\n  city\n}\n`
      )
      ui.updateDependencies([model])
      // WHY: an edit of the block's document (not the field's) changes the field's annotations —
      // nothing derived before the edit is kept.
      expect(text(model.fieldAnnotations(city, opts))).toEqual(['meta.label Town'])
    }
  )

  it('each variant is the same array, and the two differ', () => {
    const d = new AtscriptDoc('file:///proj/office.as', config)
    d.update(
      `@expect.pattern '^[A-Z]'\ntype Code = string\nexport interface Office {\n  @meta.label 'Office code'\n  code: Code\n  name: string\n}\n`
    )
    const code = propAt(d, 'Office', 'code')
    const own = d.fieldAnnotations(code, { type: false })
    const full = d.fieldAnnotations(code)
    // WHY: each variant is computed once per documents epoch, in a cache of its own — one asked
    // first must not answer for the other.
    expect(d.fieldAnnotations(code, { type: false })).toBe(own)
    expect(d.fieldAnnotations(code)).toBe(full)
    expect(text(own)).toEqual(['meta.label Office code'])
    expect(text(full)).toEqual(['meta.label Office code', 'expect.pattern ^[A-Z]'])
    // WHY: a field with no annotations is an empty array in both variants, not `undefined`
    const name = propAt(d, 'Office', 'name')
    expect(d.fieldAnnotations(name, { type: false })).toEqual([])
    expect(d.fieldAnnotations(name)).toEqual([])
  })

  it('completes the structure model only for a field an entry of its blocks may name', () => {
    const model = new AtscriptDoc('file:///proj/office.as', config)
    model.update(OFFICE)
    const ui = new AtscriptDoc('file:///proj/ui.as', config)
    ui.update(`import { Office } from './office'\nannotate Office {\n  @meta.readonly\n  city\n}\n`)
    ui.updateDependencies([model])
    const complete = vi.spyOn(StructureModel.prototype, 'complete')
    try {
      expect(text(model.fieldAnnotations(propAt(model, 'Office', 'cityName')))).toEqual([])
      // WHY: no entry of Office's blocks ends with `cityName` — none lands on it: the editor
      // path skips completing the whole import component (tens of ms per edit in a large one)
      expect(complete).not.toHaveBeenCalled()
      expect(text(model.fieldAnnotations(propAt(model, 'Office', 'city')))).toEqual([
        'meta.label City',
        'meta.readonly',
      ])
      // WHY: an entry ending with `city` may land on it (the model decides): completed
      expect(complete).toHaveBeenCalled()
    } finally {
      complete.mockRestore()
    }
  })

  it('a node no document declares: resolved in, and cached for, the asking document', () => {
    const a = new AtscriptDoc('file:///proj/a.as', config)
    a.update(`@meta.label 'A'\ntype Code = string\nexport interface X {\n  code: Code\n}\n`)
    const b = new AtscriptDoc('file:///proj/b.as', config)
    b.update(`@meta.label 'B'\ntype Code = string\n`)
    // (a prop built by a plugin, carrying a.as's reference `Code`: no document declares it)
    const copy = new SemanticPropNode()
    copy.carryDefinition(propAt(a, 'X', 'code').getDefinition()!)
    expect(text(a.fieldAnnotations(copy))).toEqual(['meta.label A'])
    // WHY: its result depends on the asking document (`Code` resolves there): one asked first
    // must not answer for another
    expect(text(b.fieldAnnotations(copy))).toEqual(['meta.label B'])
  })
})
