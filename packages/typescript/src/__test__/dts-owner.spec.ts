import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import { afterAll, describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'

const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dts-owner-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('.d.ts: static __owner', () => {
  it('names the owner fields of a table or a view, and of nothing else', async () => {
    writeFileSync(
      path.join(dir, 'a.as'),
      `
@db.table.ownedBy 'tenantId'
export interface NoTable { tenantId: string }
@db.table 'a'
export interface Without { tenantId: string }
@db.table 'b'
@db.table.ownedBy 'tenantId'
export interface One { tenantId: string }
@db.table 'c'
@db.table.ownedBy 'tenantId'
@db.table.ownedBy 'book-id'
export interface Several { tenantId: string, 'book-id': number }
@db.view 'd'
@db.view.for One
@db.table.ownedBy 'whose'
export interface View { whose: One.tenantId }
@db.table 'e'
export interface Child extends One { more: string }
`
    )
    const repo = await build({
      rootDir: dir,
      entries: ['a.as'],
      plugins: [tsPlugin()],
      unknownAnnotation: 'allow',
    })
    const errors = [...(await repo.diagnostics()).values()].flat().filter(m => m.severity === 1)
    expect(errors.map(m => m.message)).toEqual([])
    const [{ content }] = await repo.generate({ format: 'dts' })
    const owners = [...content.matchAll(/class (\w+) [^{]*\{(.*?)\n\}/gs)].map(([, name, body]) => [
      name,
      /^ {2}static __owner: (.*)$/m.exec(body)?.[1],
    ])
    expect(Object.fromEntries(owners)).toEqual({
      NoTable: undefined,
      Without: undefined,
      One: '"tenantId"',
      Several: '"tenantId" | "book-id"',
      View: '"whose"',
      Child: undefined,
    })
  })
})
