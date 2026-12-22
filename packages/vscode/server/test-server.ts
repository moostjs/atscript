/* eslint-disable @typescript-eslint/no-explicit-any */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { pathToFileURL } from 'url'

import type { TAtscriptPlugin } from '@atscript/core'
import { afterEach } from 'vitest'
import { TextDocument } from 'vscode-languageserver-textdocument'

import { VscodeAtscriptRepo } from './repo'

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** A temporary project holding `files` (by path, relative to it): its directory. */
export function tmpProject(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-lsp-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  return dir
}

export const uriOf = (dir: string, file: string) => pathToFileURL(path.join(dir, file)).href

/**
 * A language server on `dir` with a fake connection and editor (`open`, `change`, `save`), its
 * documents under one config with `plugins`.
 */
export function testServer(dir: string, plugins: TAtscriptPlugin[] = [], annotations?: any) {
  const textDocs = new Map<string, TextDocument>()
  const handlers: Record<string, (...args: any[]) => any> = {}
  /** The diagnostics last sent, by uri; `count`: how many times any were sent. */
  const sent = new Map<string, any[]>()
  const connection: any = new Proxy(
    {
      sendDiagnostics: (p: any) => sent.set(p.uri, p.diagnostics),
      onNotification: (method: string, h: any) => {
        handlers[method] = h
      },
      languages: { semanticTokens: { onRange: () => undefined } },
    },
    {
      get: (target: any, key: string) =>
        key in target
          ? target[key]
          : (h: unknown) => {
              if (typeof h === 'function') {
                handlers[key] = h as (...args: any[]) => any
              }
            },
    }
  )
  const documents: any = {
    onDidChangeContent: (h: any) => {
      handlers.change = h
    },
    onDidClose: (h: any) => {
      handlers.close = h
    },
    listen: () => undefined,
    get: (uri: string) => textDocs.get(uri),
  }
  const repo = new VscodeAtscriptRepo(connection, documents)
  Object.assign(repo, { root: dir, sharedConfig: { rootDir: dir, plugins, annotations } })

  /** The editor's text of `file` is `text` now. */
  const change = (file: string, text: string) => {
    const uri = uriOf(dir, file)
    const version = (textDocs.get(uri)?.version ?? 0) + 1
    const document = TextDocument.create(uri, 'atscript', version, text)
    textDocs.set(uri, document)
    handlers.change({ document })
  }
  /** Asks `handler` at `offset` of the open `file`. */
  const ask = (handler: string, file: string, offset: number, more: object = {}) => {
    const uri = uriOf(dir, file)
    const position = textDocs.get(uri)!.positionAt(offset)
    return handlers[handler]({ textDocument: { uri }, position, ...more })
  }
  const save = (file: string) =>
    handlers.onDidSaveTextDocument({ textDocument: { uri: uriOf(dir, file) } })
  const errors = (file: string): string[] | undefined =>
    sent
      .get(uriOf(dir, file))
      ?.filter(m => m.severity === 1)
      .map(m => m.message)
  return { repo, textDocs, handlers, sent, change, ask, save, errors }
}
