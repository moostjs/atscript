import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterEach, describe, expect, it } from 'vitest'

import { build } from '../build'
import type { AtscriptDoc } from '../document'
import type { SemanticNode } from '../parser/nodes'

// `export annotate Coffee { … }` (since 0.2.34): a mutating block that also exports its target.
// An importer's `Coffee` IS the declaration (not a copy): the same node wherever it is imported
// from, carrying the block's annotations; editor navigation reaches the declaration.

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Builds `files` (all entries): the documents by file name, and every diagnostic message. */
async function buildTree(files: Record<string, string>) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'atscript-reexport-')))
  dirs.push(root)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(root, name), content)
  }
  const repo = await build({ rootDir: root, entries: Object.keys(files) })
  const docs = (name: string) => repo.getDoc(`file://${path.join(root, name)}`)!
  const diagnostics = await repo.diagnostics()
  const messages = [...diagnostics.entries()].flatMap(([id, ms]) =>
    ms.map(m => `${path.basename(id)}: ${m.message}`)
  )
  return { docs, messages }
}

const COFFEE =
  "@meta.description 'Coffee'\nexport interface Coffee {\n  name: string\n  origin?: string\n}\n"
const ROASTERY =
  "import { Coffee } from './coffee'\n\n@meta.label 'Roasted'\nexport annotate Coffee {\n  @meta.label 'Name'\n  name\n}\n"
const ROW = "import { Coffee } from './roastery.ui'\nexport interface Row {\n  coffee: Coffee\n}\n"

/** `name`'s type-level annotations as build-time readers see them (with its blocks'), as text. */
function annotationsOf(owner: { doc: AtscriptDoc; node?: SemanticNode } | undefined) {
  return owner?.doc
    .declarationAnnotations(owner.node!)
    ?.map(a => `${a.name} ${a.args.map(t => t.text).join(' ')}`)
}

/** The texts of the annotations the blocks of `doc`'s import component write at `path` of `node`. */
function blockAnnotationsAt(doc: AtscriptDoc, node: SemanticNode, at: string[]) {
  const m = doc.componentStructure().complete()
  return m
    .layersAt(m.declOfNode(node)!, at)
    .flatMap(l => l.entry.ref.annotations ?? [])
    .map(a => `${a.name} ${a.args.map(t => t.text).join(' ')}`)
}

describe('export annotate: the importer gets the original declaration', () => {
  it("is the same node as the declaring file's, with the block's annotations", async () => {
    const { docs, messages } = await buildTree({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'row.as': ROW,
    })
    expect(messages).toEqual([])
    const declared = docs('coffee.as').getDeclarationOwnerNode('Coffee')!
    const imported = docs('row.as').getDeclarationOwnerNode('Coffee')!
    // (identity: the declaration itself, in its own document)
    expect(imported.node).toBe(declared.node)
    expect(imported.doc).toBe(docs('coffee.as'))
    expect(imported.node?.entity).toBe('interface')
    expect(docs('roastery.ui.as').getDeclarationOwnerNode('Coffee')!.node).toBe(declared.node)
    // (the block's top-level annotation over the declaration's own; its entry on `name`)
    expect(annotationsOf(imported)).toEqual(['meta.description Coffee', 'meta.label Roasted'])
    expect(blockAnnotationsAt(docs('row.as'), imported.node!, ['name'])).toEqual([
      'meta.label Name',
    ])
  })

  it('a target declared in the block file (not exported): the block exports it', async () => {
    const { docs, messages } = await buildTree({
      'roastery.ui.as':
        "interface Coffee {\n  name: string\n}\n@meta.label 'Roasted'\nexport annotate Coffee {}\n",
      'row.as': ROW,
    })
    expect(messages).toEqual([])
    const imported = docs('row.as').getDeclarationOwnerNode('Coffee')!
    expect(imported.doc).toBe(docs('roastery.ui.as'))
    expect(imported.node).toBe(docs('roastery.ui.as').nodes[0])
    expect(annotationsOf(imported)).toEqual(['meta.label Roasted'])
  })

  it('a name imported from two files re-exporting it: a duplicate identifier', async () => {
    const { messages } = await buildTree({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'cafe.ui.as': "import { Coffee } from './coffee'\nexport annotate Coffee {}\n",
      'row.as':
        "import { Coffee } from './roastery.ui'\nimport { Coffee } from './cafe.ui'\nexport interface Row {\n  coffee: Coffee\n}\n",
    })
    expect(messages).toContain('row.as: Duplicate identifier "Coffee"')
  })

  it('a file not re-exporting the name it imports exports nothing', async () => {
    const { messages } = await buildTree({
      'coffee.as': COFFEE,
      'roastery.ui.as': "import { Coffee } from './coffee'\nannotate Coffee {}\n",
      'row.as': ROW,
    })
    expect(messages).toContain('row.as: "./roastery.ui" has no exported member "Coffee"')
  })
})

/** The position of the `n`-th (0-based) occurrence of `word` in `doc`'s text. */
function at(doc: AtscriptDoc, word: string, n = 0) {
  const lines = doc.text.split('\n')
  let seen = 0
  for (const [line, text] of lines.entries()) {
    for (let i = text.indexOf(word); i !== -1; i = text.indexOf(word, i + 1)) {
      if (seen++ === n) {
        return { line, character: i + 1 }
      }
    }
  }
  throw new Error(`"${word}" #${n} not found`)
}

describe('export annotate: navigation reaches the declaration', () => {
  it('go-to-definition from an importer jumps to the declaration, not the block', async () => {
    const { docs } = await buildTree({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'row.as': ROW,
    })
    const row = docs('row.as')
    // (`Coffee` in `coffee: Coffee`)
    const { line, character } = at(row, 'Coffee', 1)
    const links = row.getToDefinitionAt(line, character)!
    expect(links.map(l => [path.basename(l.targetUri), l.targetRange.start])).toEqual([
      // (`Coffee` of `export interface Coffee`)
      ['coffee.as', { line: 1, character: 17 }],
    ])
  })

  it("find-usages of the declaration lists the importers' uses through the re-export", async () => {
    const { docs } = await buildTree({
      'coffee.as': COFFEE,
      'roastery.ui.as': ROASTERY,
      'row.as': ROW,
    })
    const coffee = docs('coffee.as')
    const def = coffee.registry.definitions.get('Coffee')!
    const usages = coffee
      .usageListFor(def)!
      .map(u => `${path.basename(u.uri)}:${u.range.start.line}`)
    // (the block file's import and target; the importer's import and use)
    expect(usages.sort()).toEqual(['roastery.ui.as:0', 'roastery.ui.as:3', 'row.as:0', 'row.as:2'])
  })
})

/** A file importing `X` from `./<from>` and re-exporting it (`export annotate X {}`). */
const block = (from: string) =>
  `import { X } from './${from}'\nexport annotate X {\n  @meta.label '${from}'\n  name\n}\n`

describe('export annotate: a cycle of re-exports', () => {
  it('two files re-exporting each other: an error on each import, no declaration', async () => {
    const { docs, messages } = await buildTree({ 'a.as': block('b'), 'b.as': block('a') })
    expect(messages).toContain(
      'a.as: Circular import of "X": ./a.as → ./b.as → ./a.as never reaches its declaration'
    )
    expect(messages).toContain(
      'b.as: Circular import of "X": ./b.as → ./a.as → ./b.as never reaches its declaration'
    )
    const cyclic = docs('a.as')
      .getDiagMessages()
      .find(m => m.message.startsWith('Circular import'))!
    expect(cyclic.severity).toBe(1)
    // (on the import of `X`)
    expect(cyclic.range.start).toEqual({ line: 0, character: 9 })
    expect(docs('a.as').getDeclarationOwnerNode('X')).toBeUndefined()
    expect(docs('a.as').exportedDeclaration('X')).toBeUndefined()
  })

  it('three files: an error on each import in the cycle, and on an importer of it', async () => {
    const { docs, messages } = await buildTree({
      'a.as': block('b'),
      'b.as': block('c'),
      'c.as': block('a'),
      'row.as': "import { X } from './a'\nexport interface Row {\n  x: X\n}\n",
    })
    expect(messages.filter(m => m.includes('Circular import'))).toEqual([
      'a.as: Circular import of "X": ./a.as → ./b.as → ./c.as → ./a.as never reaches its declaration',
      'b.as: Circular import of "X": ./b.as → ./c.as → ./a.as → ./b.as never reaches its declaration',
      'c.as: Circular import of "X": ./c.as → ./a.as → ./b.as → ./c.as never reaches its declaration',
      // (outside the cycle: from it to the first file met again)
      'row.as: Circular import of "X": ./row.as → ./a.as → ./b.as → ./c.as → ./a.as never reaches its declaration',
    ])
    expect(docs('row.as').getDeclarationOwnerNode('X')).toBeUndefined()
    const row = docs('row.as')
    const { line, character } = at(row, 'X', 1)
    expect(() => row.getToDefinitionAt(line, character)).not.toThrow()
    expect(() => row.usageListFor(row.registry.definitions.get('Row')!)).not.toThrow()
  })
})

describe('export annotate: a re-export reaching no declaration', () => {
  it('a block on an unknown type: an error on the import of its name', async () => {
    const { messages } = await buildTree({
      'b.as': 'export annotate Nope {}\n',
      'u.as': "import { Nope } from './b'\nexport interface U {\n  n: Nope\n}\n",
      'v.as': "import { Nope } from './u'\n",
    })
    expect(messages).toContain('u.as: "Nope" exported by ./b.as does not reach a declaration')
    // (a name its file does not export: the import check's error only)
    expect(messages).toContain('v.as: "./u" has no exported member "Nope"')
    expect(messages.filter(m => m.startsWith('v.as'))).toHaveLength(1)
  })

  it('through a further re-export: the file imported from is named', async () => {
    const { messages } = await buildTree({
      'b.as': 'export annotate Nope {}\n',
      'c.as': "import { Nope } from './b'\nexport annotate Nope {}\n",
      'u.as': "import { Nope } from './c'\n",
    })
    expect(messages).toContain('c.as: "Nope" exported by ./b.as does not reach a declaration')
    expect(messages).toContain('u.as: "Nope" exported by ./c.as does not reach a declaration')
  })
})
