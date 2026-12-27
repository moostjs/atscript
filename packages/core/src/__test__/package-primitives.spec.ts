import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterAll, describe, expect, it } from 'vitest'

import { build } from '../build'
import type { TAtscriptPlugin } from '../plugin'

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** A build of `files`. */
async function buildOf(files: Record<string, string>, plugins: TAtscriptPlugin[] = []) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-package-primitives-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  return build({ rootDir: dir, plugins })
}

/** The diagnostics of `files`, as `file:line [severity] message` (lines from 1). */
async function diagnose(files: Record<string, string>, plugins?: TAtscriptPlugin[]) {
  const diagnostics = await (await buildOf(files, plugins)).diagnostics()
  return [...diagnostics].flatMap(([id, messages]) =>
    messages.map(m => `${path.basename(id)}:${m.range.start.line + 1} [${m.severity}] ${m.message}`)
  )
}

const LIB = {
  'package.json': '{ "name": "app" }',
  'node_modules/lib/package.json': '{ "name": "lib" }',
  'node_modules/lib/customer.as': `import { Address } from './address'
export type Mail = string.email
export interface Customer { email: string.iban, again: string.iban[], address: Address, m: Mail }
`,
  'node_modules/lib/address.as': 'export interface Address { zip: zipcode | null }\n',
  'node_modules/lib/plain.as':
    'export interface Plain { x: string.email, y: Self.x }\ntype Self = Plain\n',
}

describe('primitives in a model of a package', () => {
  it('unknown ones: a warning at the import', async () => {
    expect(
      await diagnose({
        ...LIB,
        'a.as': `import { Plain } from 'lib/plain'
import { Customer } from 'lib/customer'
export interface A { p: Plain, c: Customer }`,
      })
    ).toEqual([
      'a.as:2 [2] "lib/customer" uses types that this project does not define: string.iban, zipcode. Add the plugin (or the config option "primitives") that defines them',
    ])
  })

  it('no warning with the plugin, nor for a file of the same package', async () => {
    const app = {
      'a.as': "import { Customer } from 'lib/customer'\nexport interface A { c: Customer }",
    }
    const plugin: TAtscriptPlugin = {
      name: 'iban',
      config: () => ({
        primitives: {
          string: { extensions: { iban: {} } },
          zipcode: { type: 'string' },
        },
      }),
    }
    expect(await diagnose({ ...LIB, ...app }, [plugin])).toEqual([])
    expect(
      await diagnose({
        'package.json': '{ "name": "app" }',
        'a.as': "import { B } from './b'\nexport interface A { b: B }",
        'b.as': 'export interface B { x: string.iban }',
      })
    ).toEqual(['b.as:1 [1] Unknown member "iban"'])
  })

  it('the warning follows the file of the package', async () => {
    // WHY: the unknown types of a document are kept until it changes
    const repo = await buildOf({
      ...LIB,
      'a.as': "import { Customer } from 'lib/customer'\nexport interface A { c: Customer }",
    })
    const [a] = (await repo.diagnostics()).keys()
    const doc = repo.getDoc(a)!
    const address = [...doc.transitive('dependencies')].find(d => d.id.endsWith('address.as'))!
    const unknown = () => {
      doc.clearMessages()
      return doc.getDiagMessages().map(m => /define: (.*?)\. Add/.exec(m.message)?.[1])
    }
    expect(unknown()).toEqual(['string.iban, zipcode'])
    await address.parse('export interface Address { zip: string }')
    expect(unknown()).toEqual(['string.iban'])
    await address.parse('export interface Address { zip: postcode }')
    expect(unknown()).toEqual(['string.iban, postcode'])
  })
})
