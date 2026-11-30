import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'
import type { TAtscriptAnnotatedType, TAtscriptTypeObject } from '../runtime/annotated-type'
import { isSameProp, propBase } from '../utils'

/*
 * `propBase(node)`: the field a node is. A block on an inherited prop (`annotate View { field }`,
 * `View extends Table`) gives the view a node of its own over the table's: still the table's
 * field, through overrides of overrides, in any load order (import cycles included). A chain ref,
 * an `as` copy's own node and a merged prop are fields of their own.
 */

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

type N = TAtscriptAnnotatedType
type TModules = Record<string, N>

/**
 * Builds `files` (in one build, or `partial`: one build per file), loads the modules in `order`
 * first, then the others, and returns their exports.
 */
async function load(
  files: Record<string, string>,
  opts: { order?: string[]; partial?: boolean } = {}
): Promise<TModules> {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-prop-base-'))
  dirs.push(dir)
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), text)
  }
  const groups = opts.partial ? Object.keys(files).map(f => [f]) : [Object.keys(files)]
  for (const entries of groups) {
    const repo = await build({ rootDir: dir, entries, plugins: [tsPlugin({ jsonSchema: false })] })
    const diagnostics = await repo.diagnostics()
    const errors = [...diagnostics.values()].flat().filter(m => m.severity === 1)
    expect(errors.map(m => m.message)).toEqual([])
    for (const out of await repo.generate({ format: 'js' })) {
      const name = path.basename(out.source)
      if (entries.includes(name)) {
        writeFileSync(path.join(dir, `${name}.js`), out.content)
      }
    }
  }
  const modules: TModules = {}
  for (const name of new Set([...(opts.order ?? []), ...Object.keys(files)])) {
    Object.assign(modules, await import(path.join(dir, `${name}.js`)))
  }
  return modules
}

/** The node at prop path `props` below `t`. */
const at = (t: N, ...props: string[]): N =>
  props.reduce((n, p) => (n as TAtscriptAnnotatedType<TAtscriptTypeObject>).type.props.get(p)!, t)

const label = (n: N) => n.metadata.get('meta.label')

const TASK = 'export interface Task {\n  id: number\n  title: string\n  customerId: string\n}\n'

/** A view extending `parent` (imported from `from`), with a block on its `customerId`. */
const view = (name: string, parent: string, from: string, ann: string) =>
  `import { ${parent} } from './${from}'\n` +
  `export interface ${name} extends ${parent} {}\n` +
  `annotate ${name} {\n  ${ann}\n  customerId\n}\n`

describe('propBase', () => {
  for (const partial of [false, true]) {
    describe(partial ? 'one build per file' : 'one build', () => {
      it('a block on an inherited prop: the parent’s prop', async () => {
        const { Task, TaskRow } = await load(
          { 'task.as': TASK, 'row.as': view('TaskRow', 'Task', 'task', "@meta.label 'Customer'") },
          { partial }
        )
        const row = at(TaskRow, 'customerId')
        const table = at(Task, 'customerId')
        // (the block gave the view a node of its own: identity alone says "another field")
        expect(row).not.toBe(table)
        expect(label(row)).toBe('Customer')
        expect(label(table)).toBeUndefined()
        expect(propBase(row)).toBe(table)
        expect(isSameProp(row, table)).toBe(true)
        expect(isSameProp(row, at(Task, 'title'))).toBe(false)
        // an inherited prop no block touched is the parent's node itself
        expect(at(TaskRow, 'title')).toBe(at(Task, 'title'))
      })

      it('overrides of overrides across files: resolves through each', async () => {
        const files = {
          'task.as': TASK,
          'row.as': view('TaskRow', 'Task', 'task', "@meta.label 'Customer'"),
          'row2.as': view('TaskRow2', 'TaskRow', 'row', "@meta.description 'd'"),
          // a second block on TaskRow's prop, from another file: the same override node
          'extra.as':
            "import { TaskRow } from './row'\nannotate TaskRow {\n  @meta.documentation 'p'\n  customerId\n}\n",
        }
        for (const order of [
          ['row2.as', 'extra.as'],
          ['extra.as', 'row2.as'],
        ]) {
          const { Task, TaskRow, TaskRow2 } = await load(files, { order, partial })
          const table = at(Task, 'customerId')
          const row = at(TaskRow, 'customerId')
          const row2 = at(TaskRow2, 'customerId')
          expect(new Set([table, row, row2]).size).toBe(3)
          expect(label(row2)).toBe('Customer')
          expect(row2.metadata.get('meta.documentation')).toEqual(['p'])
          expect(propBase(row)).toBe(table)
          expect(propBase(row2)).toBe(table)
          expect(isSameProp(row2, row)).toBe(true)
        }
      })

      it('a block on the middle type loaded before or after its child', async () => {
        // Leaf extends Mid extends Task; `late.as` annotates Mid's inherited prop: Leaf's module
        // may build Leaf before that block ran (Leaf then reads Task's node) or after.
        const files = {
          'task.as': TASK,
          'mid.as': "import { Task } from './task'\nexport interface Mid extends Task {}\n",
          'leaf.as': view('Leaf', 'Mid', 'mid', "@meta.description 'leaf'"),
          'late.as':
            "import { Mid } from './mid'\nannotate Mid {\n  @meta.label 'late'\n  customerId\n}\n",
        }
        for (const order of [
          ['leaf.as', 'late.as'],
          ['late.as', 'leaf.as'],
        ]) {
          const { Task, Mid, Leaf } = await load(files, { order, partial })
          const table = at(Task, 'customerId')
          expect(at(Mid, 'customerId')).not.toBe(table)
          expect(propBase(at(Mid, 'customerId'))).toBe(table)
          expect(propBase(at(Leaf, 'customerId'))).toBe(table)
          expect(isSameProp(at(Leaf, 'customerId'), at(Mid, 'customerId'))).toBe(true)
        }
      })
    })
  }

  it('an import cycle (pending shells), loaded from either side', async () => {
    const files = {
      'cyc-task.as':
        "import { CycRow } from './cyc-row'\n" +
        'export interface CycTask {\n  id: number\n  customerId: string\n  rows?: CycRow[]\n}\n' +
        // (reads CycRow's prop: waits for CycRow's shell, registered pending by its module)
        'export interface CycLeaf extends CycRow {}\n' +
        "annotate CycLeaf {\n  @meta.description 'leaf'\n  customerId\n}\n",
      'cyc-row.as': view('CycRow', 'CycTask', 'cyc-task', "@meta.label 'Customer'"),
    }
    for (const order of [['cyc-task.as'], ['cyc-row.as']]) {
      const { CycTask, CycRow, CycLeaf } = await load(files, { order })
      const table = at(CycTask, 'customerId')
      const row = at(CycRow, 'customerId')
      const leaf = at(CycLeaf, 'customerId')
      expect(new Set([table, row, leaf]).size).toBe(3)
      // CycLeaf's node is over CycRow's override (it waited for it): its label reads through
      expect(label(leaf)).toBe('Customer')
      expect(propBase(row)).toBe(table)
      expect(propBase(leaf)).toBe(table)
    }
  })

  const MISC =
    "import { Task } from './task'\n" +
    // chain refs
    'export type TitleRef = Task.title\n' +
    'export interface TaskRef {\n  x: Task.title\n}\n' +
    'export interface RefView extends TaskRef {}\n' +
    "annotate RefView {\n  @meta.label 'X'\n  x\n}\n" +
    // `as` copies (one through a path), a view of a copy
    "export annotate Task as TaskForm {\n  @meta.label 'T'\n  title\n}\n" +
    'export interface FormView extends TaskForm {}\n' +
    "annotate FormView {\n  @meta.description 'v'\n  title\n}\n" +
    'export interface Address {\n  city: string\n}\n' +
    'export interface Client {\n  address: Address\n}\n' +
    "export annotate Client as ClientForm {\n  @meta.label 'C'\n  address.city\n}\n" +
    // a prop both merge members declare, a view of the merge
    'export interface A {\n  x: string\n}\n' +
    'export interface B {\n  x: string\n}\n' +
    'export interface M extends A, B {}\n' +
    'export interface MV extends M {}\n' +
    "annotate MV {\n  @meta.label 'mx'\n  x\n}\n"

  // (the tests below only read nodes: one build serves them all)
  let misc: TModules
  beforeAll(async () => {
    misc = await load({ 'task.as': TASK, 'misc.as': MISC })
  })

  it('a chain ref is a reference, not the field it names', () => {
    const { Task, TitleRef, TaskRef, RefView } = misc
    const title = at(Task, 'title')
    expect(propBase(TitleRef)).toBe(TitleRef)
    expect(isSameProp(TitleRef, title)).toBe(false)
    expect(propBase(at(TaskRef, 'x'))).toBe(at(TaskRef, 'x'))
    expect(isSameProp(at(TaskRef, 'x'), title)).toBe(false)
    // a block on a view's inherited chain-ref prop: the parent's prop (the ref), not its target
    expect(at(RefView, 'x')).not.toBe(at(TaskRef, 'x'))
    expect(propBase(at(RefView, 'x'))).toBe(at(TaskRef, 'x'))
  })

  it('an `as` copy’s own nodes are a copy', () => {
    const { Task, TaskForm, FormView, Client, ClientForm } = misc
    const title = at(TaskForm, 'title')
    expect(label(title)).toBe('T')
    expect(propBase(TaskForm)).toBe(TaskForm)
    expect(propBase(title)).toBe(title)
    expect(isSameProp(title, at(Task, 'title'))).toBe(false)
    // every node the copy's entry goes through is the copy's own
    const address = at(ClientForm, 'address')
    expect(propBase(address)).toBe(address)
    expect(isSameProp(address, at(Client, 'address'))).toBe(false)
    expect(propBase(at(ClientForm, 'address', 'city'))).toBe(at(ClientForm, 'address', 'city'))
    // a prop the copy has no entry for is the target's node (shared)
    expect(at(TaskForm, 'id')).toBe(at(Task, 'id'))
    // a block on a view of the copy: the copy's field
    expect(propBase(at(FormView, 'title'))).toBe(title)
  })

  it('a view of an `as` copy in an import cycle, loaded from either side', async () => {
    const files = {
      'a.as':
        "import { FormView } from './b'\n" +
        'export interface Task {\n  id: number\n  title: string\n  v?: FormView\n}\n' +
        "export annotate Task as TaskForm {\n  @meta.label 'T'\n  title\n}\n",
      'b.as':
        "import { TaskForm } from './a'\n" +
        'export interface FormView extends TaskForm {}\n' +
        "annotate FormView {\n  @meta.description 'v'\n  title\n}\n" +
        'export interface FormView2 extends TaskForm {}\n',
    }
    for (const order of [['a.as'], ['b.as']]) {
      const { Task, TaskForm, FormView, FormView2 } = await load(files, { order })
      const title = at(TaskForm, 'title')
      expect(label(title)).toBe('T')
      expect(propBase(title)).toBe(title)
      // a view without a block holds the copy's node itself
      expect(at(FormView2, 'title')).toBe(title)
      // FormView's override is over the copy's node (it waited for it): it reads the copy's label
      expect(label(at(FormView, 'title'))).toBe('T')
      expect(propBase(at(FormView, 'title'))).toBe(title)
      expect(isSameProp(at(FormView, 'title'), at(Task, 'title'))).toBe(false)
    }
  })

  it('a block on an `as` copy’s target (an inherited prop), loaded before or after the copy', async () => {
    const files = {
      'base.as': 'export interface Base {\n  id: number\n  customerId: string\n}\n',
      'task.as': "import { Base } from './base'\nexport interface Task extends Base {}\n",
      'form.as':
        "import { Task } from './task'\nexport annotate Task as TaskForm {\n  @meta.label 'F'\n  customerId\n}\n",
      'tb.as':
        "import { Task } from './task'\nannotate Task {\n  @meta.label 'tb'\n  customerId\n}\n",
    }
    for (const order of [
      ['form.as', 'tb.as'],
      ['tb.as', 'form.as'],
    ]) {
      const { Base, Task, TaskForm } = await load(files, { order })
      expect(propBase(at(Task, 'customerId'))).toBe(at(Base, 'customerId'))
      // the copy's entry is its own node, over Task's override or over Base's node alike
      expect(propBase(at(TaskForm, 'customerId'))).toBe(at(TaskForm, 'customerId'))
      expect(isSameProp(at(TaskForm, 'customerId'), at(Task, 'customerId'))).toBe(false)
      // a prop the copy has no entry for is Base's field
      expect(propBase(at(TaskForm, 'id'))).toBe(at(Base, 'id'))
    }
  })

  it('an `as` copy of a type of the other module of its import cycle, with a block on the copy there', async () => {
    const files = {
      'x.as':
        "import { XForm } from './f'\n" +
        'export interface X {\n  id: number\n  address: Addr\n  f?: XForm\n}\n' +
        'export interface Addr {\n  city: string\n}\n' +
        // (a block on a node of the copy's entry path: still the copy's own node)
        "annotate XForm {\n  @meta.description 'd'\n  address\n}\n",
      'f.as':
        "import { X } from './x'\n" +
        "export annotate X as XForm {\n  @meta.label 'T'\n  address.city\n}\n" +
        'export interface XV extends XForm {}\n' +
        "annotate XV {\n  @meta.description 'v'\n  address.city\n}\n",
    }
    for (const order of [['x.as'], ['f.as']]) {
      const { X, XForm, XV } = await load(files, { order })
      const address = at(XForm, 'address')
      const city = at(XForm, 'address', 'city')
      expect(propBase(address)).toBe(address)
      expect(propBase(city)).toBe(city)
      expect(isSameProp(address, at(X, 'address'))).toBe(false)
      expect(propBase(at(XV, 'address'))).toBe(address)
      expect(propBase(at(XV, 'address', 'city'))).toBe(city)
    }
  })

  it('a merged prop is a field of its own', () => {
    const { A, B, M, MV } = misc
    const x = at(M, 'x')
    expect(propBase(x)).toBe(x)
    expect(isSameProp(x, at(A, 'x'))).toBe(false)
    expect(isSameProp(x, at(B, 'x'))).toBe(false)
    expect(propBase(at(MV, 'x'))).toBe(x)
  })

  it('any other node is itself', () => {
    const { Task } = misc
    expect(propBase(Task)).toBe(Task)
    expect(propBase(at(Task, 'id'))).toBe(at(Task, 'id'))
  })

  it('a second copy of the runtime (ESM + CJS, a duplicate install) resolves overrides the first made: their key is a registered symbol', async () => {
    const { Task, TaskRow } = await load({
      'task.as': TASK,
      'row.as': view('TaskRow', 'Task', 'task', "@meta.label 'Customer'"),
    })
    // (`blocks.ts` imported under another id: a module instance of its own)
    const second = (await import(
      /* @vite-ignore */ `${path.join(__dirname, '../runtime/blocks.ts')}?second`
    )) as typeof import('../runtime/blocks')
    expect(second.isSameProp).not.toBe(isSameProp)
    const row = at(TaskRow, 'customerId')
    const table = at(Task, 'customerId')
    expect(second.propBase(row)).toBe(table)
    expect(second.isSameProp(row, table)).toBe(true)
  })
})
