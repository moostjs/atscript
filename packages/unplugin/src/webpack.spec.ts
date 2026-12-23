import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'
import webpack from 'webpack'

import atscript from './adapters/webpack'

// A real webpack build: webpack runs the plugin's `resolveId` again on what it returned.

const pkg = path.resolve(__dirname, '..')
const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Builds `entry` with `src/a.as` (which imports `src/b.as`) and returns what the bundle exports. */
async function build(entry: (dir: string) => string): Promise<Record<string, any>> {
  // (inside the package: the generated code's `@atscript/typescript` resolves from it)
  const dir = mkdtempSync(path.join(pkg, 'test', '.tmp-webpack-'))
  dirs.push(dir)
  mkdirSync(path.join(dir, 'src'))
  writeFileSync(path.join(dir, 'src/b.as'), 'export interface B {\n  id: string\n}\n')
  writeFileSync(
    path.join(dir, 'src/a.as'),
    "import { B } from './b'\nexport interface A {\n  b: B\n}\n"
  )
  writeFileSync(path.join(dir, 'main.js'), entry(dir))
  const errors = await new Promise<string[]>((resolve, reject) => {
    webpack(
      {
        mode: 'development',
        devtool: false,
        target: 'node',
        context: dir,
        entry: './main.js',
        output: {
          path: path.join(dir, 'out'),
          filename: 'main.cjs',
          library: { type: 'commonjs2' },
        },
        resolve: { alias: { '@': path.join(dir, 'src') } },
        plugins: [atscript({ root: dir })],
      },
      (error, stats) => {
        if (error) {
          reject(error)
        } else {
          resolve((stats?.compilation.errors ?? []).map(e => e.message))
        }
      }
    )
  })
  expect(errors).toEqual([])
  return createRequire(import.meta.url)(path.join(dir, 'out/main.cjs'))
}

describe('a webpack build', { timeout: 30_000 }, () => {
  it.each([
    ['a relative path', () => './src/a.as'],
    ['an absolute path', (dir: string) => path.join(dir, 'src/a.as')],
    ['a webpack alias', () => '@/a.as'],
  ])('imports a `.as` file by %s, and the one it imports', async (_, specifier) => {
    const { A } = await build(dir => `export { A } from ${JSON.stringify(specifier(dir))}\n`)
    expect(A.validator().validate({ b: { id: 'x' } }, true)).toBe(true)
    expect(A.validator().validate({ b: { id: 1 } }, true)).toBe(false)
  })
})
