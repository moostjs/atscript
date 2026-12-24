import path from 'path'

import ts from 'typescript'
import { expect, it } from 'vitest'

/*
 * The type guards of nodes tell the node classes from each other: after one is ruled out, the
 * node is still a `SemanticNode`, not `never`.
 */

const root = path.resolve(import.meta.dirname, '../../../..')

const SOURCE = `
import { isConst, isImport, isInterface, isType, type SemanticNode } from '@atscript/core'

export function ruledOut(n: SemanticNode): string | undefined {
  if (isConst(n) || isType(n) || isImport(n)) {
    return n.id
  }
  return isInterface(n) ? String(n.hasExtends) : n.entity
}

export function used(n: SemanticNode): string {
  const kind = isType(n) ? 'type' : isConst(n) ? 'const' : isImport(n) ? 'import' : 'other'
  return kind + n.entity
}
`

it('a guard leaves the node usable where it does not match', () => {
  const file = path.join(root, 'packages/core/src/__test__/node-guards.virtual.ts')
  const { config } = ts.readConfigFile(path.join(root, 'tsconfig.base.json'), ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent({ ...config, files: [file] }, ts.sys, root)
  const host = ts.createCompilerHost(options)
  const { fileExists, getSourceFile } = host
  host.fileExists = name => name === file || fileExists(name)
  host.getSourceFile = (name, ...rest) =>
    name === file ? ts.createSourceFile(name, SOURCE, rest[0]) : getSourceFile(name, ...rest)
  const program = ts.createProgram([file], options, host)
  const source = program.getSourceFile(file)
  const errors = program.getSemanticDiagnostics(source)
  expect(errors.map(e => ts.flattenDiagnosticMessageText(e.messageText, '\n'))).toEqual([])
})
