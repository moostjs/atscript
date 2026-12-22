import { readFileSync } from 'fs'
import path from 'path'

import { AnnotationSpec, build } from '@atscript/core'
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from 'vitest'
import { TextDocument } from 'vscode-languageserver-textdocument'

import { testServer, tmpProject, uriOf } from './test-server'

/* Rename Symbol on a property: every place naming it follows, and nothing else. */

const annotations = {
  my: {
    ref: new AnnotationSpec({ argument: { name: 't', type: 'ref' } }),
    path: new AnnotationSpec({
      argument: {
        name: 'p',
        type: 'string',
        fieldScope: () => ({ allowedTypes: ['Admin'], unqualifiedTarget: 'Admin' }),
      },
    }),
    where: new AnnotationSpec({
      argument: {
        name: 'q',
        type: 'query',
        fieldScope: () => ({ allowedTypes: ['Admin'], unqualifiedTarget: 'Admin' }),
      },
    }),
  },
}

/**
 * Renames the property at the `|` marks of `files` (each place in turn, in a new server) to
 * `renamed_`: the resulting files, the same from every place, and without a new diagnostic.
 */
async function rename(files: Record<string, string>) {
  const marks: Array<[string, number]> = []
  const clean: Record<string, string> = {}
  for (const [name, text] of Object.entries(files)) {
    const parts = text.split('|>')
    clean[name] = parts.join('')
    let at = 0
    for (const part of parts.slice(0, -1)) {
      at += part.length
      marks.push([name, at])
    }
  }
  expect(await problems(clean)).toEqual([])
  const outcomes: Array<Record<string, string>> = []
  for (const [file, offset] of marks) {
    const dir = tmpProject(clean)
    const s = testServer(dir, [], annotations)
    s.repo.checksDelay = 0
    for (const [name, text] of Object.entries(clean)) {
      s.change(name, text)
    }
    await s.repo.currentCheck
    const { changes } = await s.ask('onRenameRequest', file, offset, { newName: 'renamed_' })
    const out: Record<string, string> = {}
    for (const [name, text] of Object.entries(clean)) {
      const uri = uriOf(dir, name)
      out[name] = TextDocument.applyEdits(
        TextDocument.create(uri, 'atscript', 0, text),
        changes[uri] ?? []
      )
    }
    outcomes.push(out)
  }
  for (const out of outcomes) {
    expect(out).toEqual(outcomes[0])
  }
  expect(await problems(outcomes[0])).toEqual([])
  return outcomes[0]
}

async function problems(files: Record<string, string>) {
  const dir = tmpProject(files)
  const repo = await build({ rootDir: dir, annotations })
  return [...(await repo.diagnostics()).values()]
    .flat()
    .flatMap(m => (m.severity === 1 ? [m.message] : []))
}

describe('Rename Symbol on a property', () => {
  it('through an interface extending its own, in every kind of reference', async () => {
    const out = await rename({
      'user.as': `export interface User {
  id: string
  |>name: string
}
export interface Admin extends User {
  level: number
}
export interface Other {
  name: string
}
`,
      'a.as': `import { User, Admin, Other } from './user'
export interface A {
  @my.ref User.name
  a: User.|>name
  b: Admin.|>name
  c: User['name']
  o: Other.name
  name: string
  own: A.name
  @my.path 'name'
  @my.where \`name = 'x' and Admin.name = 'y'\`
  q: string
}
annotate User {
  @meta.label 'x'
  name
}
annotate Other {
  @meta.label 'x'
  name
}
export annotate Admin as Boss {
  @meta.label 'y'
  |>name
}
export type BossName = Boss.name
export interface Z extends Admin {
  z: Z.name
}
`,
    })
    expect(out['user.as']).toBe(`export interface User {
  id: string
  renamed_: string
}
export interface Admin extends User {
  level: number
}
export interface Other {
  name: string
}
`)
    expect(out['a.as']).toBe(`import { User, Admin, Other } from './user'
export interface A {
  @my.ref User.renamed_
  a: User.renamed_
  b: Admin.renamed_
  c: User['renamed_']
  o: Other.name
  name: string
  own: A.name
  @my.path 'renamed_'
  @my.where \`renamed_ = 'x' and Admin.renamed_ = 'y'\`
  q: string
}
annotate User {
  @meta.label 'x'
  renamed_
}
annotate Other {
  @meta.label 'x'
  name
}
export annotate Admin as Boss {
  @meta.label 'y'
  renamed_
}
export type BossName = Boss.renamed_
export interface Z extends Admin {
  z: Z.renamed_
}
`)
  })

  it('a nested property, also below an array and another segment of its name', async () => {
    const out = await rename({
      'user.as': `export interface User {
  city: {
    |>city: string
    list: {
      city: number
    }[]
  }
  tags: {
    city: string
  }[]
}
export interface Admin extends User {
  level: number
}
`,
      'a.as': `import { User, Admin } from './user'
export interface A {
  @my.ref User.city.city
  a: User.city.|>city
  b: Admin['city']['city']
  c: User.city
  @my.path 'city.city'
  d: string
}
annotate User {
  @meta.label 'x'
  city.|>city
  @meta.label 'y'
  city.list.city
  @meta.label 'z'
  tags.city
}
`,
    })
    expect(out['user.as']).toContain('  city: {\n    renamed_: string\n    list: {\n      city')
    expect(out['a.as']).toBe(`import { User, Admin } from './user'
export interface A {
  @my.ref User.city.renamed_
  a: User.city.renamed_
  b: Admin['city']['renamed_']
  c: User.city
  @my.path 'city.renamed_'
  d: string
}
annotate User {
  @meta.label 'x'
  city.renamed_
  @meta.label 'y'
  city.list.city
  @meta.label 'z'
  tags.city
}
`)
  })

  it('a property of an array item, named by an annotate entry', async () => {
    const out = await rename({
      'user.as': 'export interface User {\n  tags: {\n    |>city: string\n  }[]\n}\n',
      'a.as':
        "import { User } from './user'\nannotate User {\n  @meta.label 'z'\n  tags.|>city\n}\n",
    })
    expect(out['a.as']).toContain('tags.renamed_')
  })

  it('a property of a type alias, reached through documents not naming it', async () => {
    const out = await rename({
      'x.as': 'export type X = {\n  |>name: string\n  other: X.name\n}\n',
      'y.as': "import { X } from './x'\nexport interface Y {\n  x: X\n  list: X[]\n}\n",
      'z.as':
        "import { Y } from './y'\nexport interface Z {\n  n: Y.x.|>name\n}\nannotate Y {\n  @meta.label 'n'\n  x.name\n}\n",
    })
    expect(out['x.as']).toBe('export type X = {\n  renamed_: string\n  other: X.renamed_\n}\n')
    expect(out['z.as']).toBe(
      "import { Y } from './y'\nexport interface Z {\n  n: Y.x.renamed_\n}\nannotate Y {\n  @meta.label 'n'\n  x.renamed_\n}\n"
    )
  })

  it('a property two merged types declare: both, from a place naming the merged one', async () => {
    const out = await rename({
      'x.as':
        'export interface A {\n  k: string\n}\nexport interface B {\n  k: string\n}\nexport type AB = A & B\nexport type K = AB.|>k\n',
      'y.as': "import { A } from './x'\nexport type AK = A.k\n",
    })
    expect(out['x.as'].match(/renamed_/gu)).toHaveLength(3)
    expect(out['y.as']).toContain('A.renamed_')
  })

  it('a member of a union: with the others a path through it names, from any place', async () => {
    const out = await rename({
      'x.as':
        'export interface A {\n  |>k: string\n}\nexport interface B {\n  |>k: number\n}\nexport interface C {\n  k: string\n}\nexport type U = A | B\nexport type V = B | C\n',
      'y.as':
        "import { U, A, C } from './x'\nexport type K = U.|>k\nexport type AK = A.k\nexport interface R {\n  @my.ref U.k\n  c: C.k\n}\n",
    })
    // (no path names C's `k` with B's: it stays)
    expect(out['x.as']).toBe(
      'export interface A {\n  renamed_: string\n}\nexport interface B {\n  renamed_: number\n}\nexport interface C {\n  k: string\n}\nexport type U = A | B\nexport type V = B | C\n'
    )
    expect(out['y.as']).toBe(
      "import { U, A, C } from './x'\nexport type K = U.renamed_\nexport type AK = A.renamed_\nexport interface R {\n  @my.ref U.renamed_\n  c: C.k\n}\n"
    )
  })

  it('a quoted property keeps its quotes', async () => {
    const block = (name: string) => `annotate X {\n  @meta.label 'l'\n  '${name}'\n}\n`
    const out = await rename({
      'x.as': `export interface X {\n  '|>first-name': string\n}\nexport type N = X['|>first-name']\n${block('|>first-name')}`,
    })
    expect(out['x.as']).toBe(
      `export interface X {\n  'renamed_': string\n}\nexport type N = X['renamed_']\n${block('renamed_')}`
    )
  })
})

describe('Rename Symbol before the editor applied it', () => {
  it('leaves the documents as the editor has them', async () => {
    const text = 'export interface User {\n  name: string\n}\nexport type N = User.name\n'
    const dir = tmpProject({ 'user.as': text })
    const s = testServer(dir)
    s.repo.checksDelay = 0
    s.change('user.as', text)
    await s.repo.currentCheck
    await s.ask('onRenameRequest', 'user.as', text.indexOf('User') + 1, { newName: 'Person' })
    // (cancelled in the preview: nothing changed)
    expect((await s.repo.openDocument(uriOf(dir, 'user.as'))).text).toBe(text)
    expect(readFileSync(path.join(dir, 'user.as'), 'utf8')).toBe(text)
  })
})
