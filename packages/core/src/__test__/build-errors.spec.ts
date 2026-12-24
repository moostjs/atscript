import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterEach, expect, it } from 'vitest'

import { build } from '../build'
import type { TAtscriptPlugin } from '../plugin'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Prints a document's first name, and refuses the one named `Broken`. */
const printer: TAtscriptPlugin = {
  name: 'printer',
  render(doc) {
    const { id } = doc.nodes[0]
    if (id === 'Broken') {
      throw new Error('no code for Broken')
    }
    return [{ fileName: `${id}.txt`, content: id! }]
  },
}

it('write() fails on a document that does not render, or writes the others with onError', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-build-errors-'))
  dirs.push(dir)
  writeFileSync(path.join(dir, 'a.as'), 'export interface Broken { }\n')
  writeFileSync(path.join(dir, 'b.as'), 'export interface Good { }\n')
  const repo = await build({ rootDir: dir, plugins: [printer] })
  await expect(repo.write({ format: 'txt' })).rejects.toThrow('no code for Broken')

  const failed: string[] = []
  const out = await repo.write({ format: 'txt' }, undefined, (_, error) => {
    failed.push(error.message)
  })
  expect(failed).toEqual(['no code for Broken'])
  expect(out.map(o => path.basename(o.target))).toEqual(['Good.txt'])
})
