import { readFileSync } from 'fs'
import path from 'path'

import { describe, expect, it } from 'vitest'

import { tmpProject } from '../server/test-server'
import { MIN_CORE_VERSION, outdatedCore, outdatedCoreMessage } from './core-version'

/** What the check says of a `node_modules` whose core's package.json is `content`. */
const check = (content?: string) =>
  outdatedCore(tmpProject(content === undefined ? {} : { '@atscript/core/package.json': content }))

describe('the version of the core the server runs on', () => {
  it('one older than the minimum is outdated', () => {
    const [major, minor, patch] = MIN_CORE_VERSION.split('.').map(Number)
    const older = [`${major}.${minor}.${patch - 1}`, `${major}.${minor - 1}.999`, '0.1.9']
    const enough = [
      MIN_CORE_VERSION,
      `${MIN_CORE_VERSION}-beta.1`,
      `${major}.${minor}.${patch + 100}`,
      `${major}.${minor + 1}.0`,
      `${major + 1}.0.0`,
    ]
    for (const version of older) {
      expect(check(JSON.stringify({ version }))).toBe(version)
    }
    for (const version of enough) {
      expect(check(JSON.stringify({ version }))).toBeUndefined()
    }
  })

  it('one that cannot be read is not judged', () => {
    expect(check()).toBeUndefined()
    expect(check('{')).toBeUndefined()
    expect(check('{}')).toBeUndefined()
  })

  it('the message names both versions', () => {
    const message = outdatedCoreMessage('0.2.1', '/p')
    expect(message).toContain('@atscript/core 0.2.1')
    expect(message).toContain(`${MIN_CORE_VERSION} or newer: update the package`)
  })

  it('the minimum is not beyond the next release', () => {
    // (the extension and the core are released together, under one version)
    const pkg = path.join(__dirname, '../../core/package.json')
    const { version } = JSON.parse(readFileSync(pkg, 'utf8')) as { version: string }
    const [major, minor, patch] = version.split('.').map(Number)
    const next = [`${major}.${minor}.${patch + 1}`, `${major}.${minor + 1}.0`, `${major + 1}.0.0`]
    const dir = tmpProject({ '@atscript/core/package.json': JSON.stringify({ version }) })
    expect(outdatedCore(dir) === undefined || next.includes(MIN_CORE_VERSION)).toBe(true)
  })
})
