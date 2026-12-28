import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { afterAll, beforeAll, expect, it } from 'vitest'

/*
 * Vitest's module cache on disk (`fsModuleCache`), keyed by a module's own text: a run after a
 * change of an imported `.as` file, or of the atscript config, tests the types as they are now.
 * Real Vitest runs of a small project, each in a process of its own.
 */

const vitest = path.join(
  path.dirname(createRequire(import.meta.url).resolve('vitest/package.json')),
  'vitest.mjs'
)
let dir = ''

const write = (name: string, content: string) => writeFileSync(path.join(dir, name), content)

const writeConfig = (tag: string) =>
  write(
    'atscript.config.mjs',
    `import { tsPlugin } from '@atscript/typescript'
const primitives = { code: { type: 'string', tags: ['${tag}'] } }
export default { plugins: [tsPlugin(), { name: 'test', config: () => ({ primitives }) }] }
`
  )

beforeAll(() => {
  dir = mkdtempSync(path.join(__dirname, '../test/.tmp-vitest-cache-'))
  write('base.as', 'export interface Base {\n  id: code\n}\n')
  write('user.as', "import { Base } from './base'\n\nexport interface User extends Base {}\n")
  writeConfig('one')
  write(
    'user.spec.ts',
    `import { writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { User } from './user.as'
it('writes the props of User', () => {
  const props = [...User.type.props].map(([name, prop]) => [name, ...prop.type.tags].join(' '))
  writeFileSync(${JSON.stringify(path.join(dir, 'props.json'))}, JSON.stringify(props))
})
`
  )
  // (Vitest 4 has the options below `experimental`)
  const cache = `fsModuleCache: true, fsModuleCachePath: ${JSON.stringify(path.join(dir, 'cache'))}`
  write(
    'vitest.config.ts',
    `import atscript from '../../src/adapters/vite'
export default { plugins: [atscript()], test: { ${cache}, experimental: { ${cache} } } }
`
  )
})

afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

/** The props of `User` (with their tags) in a Vitest run of the project. */
function run(): string[] {
  execFileSync(process.execPath, [vitest, 'run', '--root', dir], { cwd: dir, stdio: 'pipe' })
  return JSON.parse(readFileSync(path.join(dir, 'props.json'), 'utf8')) as string[]
}

it('compiles `.as` modules again whose imports or config changed', { timeout: 60_000 }, () => {
  expect(run()).toEqual(['id code one'])
  write('base.as', 'export interface Base {\n  id: code\n  name: code\n}\n')
  expect(run()).toEqual(['id code one', 'name code one'])
  writeConfig('two')
  expect(run()).toEqual(['id code two', 'name code two'])
})
