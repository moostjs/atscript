import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterAll, describe, expect, it } from 'vitest'

import { build } from '../build'

/* Several import statements of one file: the names of each are checked. */

const X =
  'export interface A { a: string }\nexport interface B { b: string }\ninterface Priv { p: string }\n'

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function check(main: string) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dup-import-'))
  dirs.push(dir)
  const files: Record<string, string> = {
    'x.as': X,
    'm.as': main,
    'node_modules/lib/package.json': '{ "name": "lib" }',
    'node_modules/lib/x.as': X,
  }
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  const repo = await build({ rootDir: dir, entries: ['m.as'] })
  const messages = [...(await repo.diagnostics()).values()].flat()
  return messages.map(m => `${m.range.start.line}: ${m.message}`)
}

describe('two import statements of one file', () => {
  it.each([
    ['./x', './x.as'],
    ['./x.as', './x'],
    ['./x', './x'],
    ['lib/x', 'lib/x'],
    ['lib/x', 'lib/x.as'],
    ['lib/x', './node_modules/lib/x'],
  ])('%s and %s: a name either does not export is reported', async (first, second) => {
    const body = 'export interface M { a: A\n b: B }\n'
    expect(
      await check(`import { A, Nope } from '${first}'\nimport { B } from '${second}'\n${body}`)
    ).toEqual([`0: "${first}" has no exported member "Nope"`])
    const late = await check(
      `import { A } from '${first}'\nimport { B, Priv } from '${second}'\n${body}`
    )
    expect(late).toHaveLength(1)
    expect(late[0]).toMatch(/^1: .* has no exported member "Priv"$/u)
    expect(
      await check(`import { A } from '${first}'\nimport { B } from '${second}'\n${body}`)
    ).toEqual([])
  })
})
