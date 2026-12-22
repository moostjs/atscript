import * as fs from 'fs'
import * as path from 'path'

/* eslint-disable @typescript-eslint/no-non-null-assertion */
import type { ExtensionContext } from 'vscode'
import { Uri, workspace, window, commands } from 'vscode'
import type { LanguageClientOptions, ServerOptions } from 'vscode-languageclient/node'
import { LanguageClient, TransportKind } from 'vscode-languageclient/node'

import { outdatedCore, outdatedCoreMessage } from './core-version'
import { protocolUri } from './uri'

let client: LanguageClient | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined

const RETRY_INTERVAL = 60_000

const NOT_FOUND =
  'Atscript: @atscript/core not found in project. LSP features require @atscript/core to be installed. Retrying in 60s...'

/** The `node_modules` folders whose outdated core was reported. */
const reportedOutdated = new Set<string>()

/**
 * Reads the production dependencies from the extension's package.json
 */
function getRequiredDependencies(extensionPath: string): string[] {
  try {
    const pkgPath = path.join(extensionPath, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
    return Object.keys(pkg.dependencies || {})
  } catch {
    return ['@atscript/core']
  }
}

/**
 * Gets the workspace folder paths from VSCode
 */
function getWorkspacePaths(): string[] {
  return (workspace.workspaceFolders || []).map(f => f.uri.fsPath)
}

/**
 * Finds a dependency by checking workspace node_modules first, then extension local.
 * Returns the node_modules directory path where the dep was found, or undefined.
 */
function findDependency(
  dep: string,
  workspacePaths: string[],
  extensionPath: string
): string | undefined {
  // Check workspace node_modules first
  for (const wsPath of workspacePaths) {
    const nodeModulesDir = path.join(wsPath, 'node_modules')
    if (fs.existsSync(path.join(nodeModulesDir, dep))) {
      return nodeModulesDir
    }
  }
  // Check extension's own node_modules
  const extNodeModules = path.join(extensionPath, 'node_modules')
  if (fs.existsSync(path.join(extNodeModules, dep))) {
    return extNodeModules
  }
  return undefined
}

/**
 * Checks all dependencies and returns the node_modules path to use for NODE_PATH,
 * or undefined if deps are not found.
 */
function resolveDependencies(
  deps: string[],
  workspacePaths: string[],
  extensionPath: string
): string | undefined {
  let resolvedPath: string | undefined
  for (const dep of deps) {
    const found = findDependency(dep, workspacePaths, extensionPath)
    if (!found) {
      return undefined
    }
    // Use the first resolved path (all deps should ideally come from the same location)
    if (!resolvedPath) {
      resolvedPath = found
    }
  }
  return resolvedPath
}

export function activate(context: ExtensionContext) {
  const extensionPath = context.extensionUri.fsPath
  const deps = getRequiredDependencies(extensionPath)

  function startLanguageServer(nodeModulesPath: string) {
    if (client) {
      return
    }

    const serverModule = Uri.joinPath(context.extensionUri, 'dist', 'server.cjs').fsPath
    const debugOptions = { execArgv: ['--nolazy', '--inspect=6009'] }

    // Set NODE_PATH so the server process can resolve @atscript/core
    const serverEnv = {
      ...process.env,
      NODE_PATH: [process.env.NODE_PATH, nodeModulesPath].filter(Boolean).join(path.delimiter),
    }

    const serverOptions: ServerOptions = {
      run: {
        module: serverModule,
        transport: TransportKind.ipc,
        options: { env: serverEnv },
      },
      debug: {
        module: serverModule,
        transport: TransportKind.ipc,
        options: { ...debugOptions, env: serverEnv },
      },
    }

    const clientOptions: LanguageClientOptions = {
      documentSelector: [{ scheme: 'file', language: 'atscript' }],
      // (one id per file: the server's own, see `protocolUri`)
      uriConverters: { code2Protocol: protocolUri, protocol2Code: value => Uri.parse(value) },
      synchronize: {
        fileEvents: [
          workspace.createFileSystemWatcher('**/*.as'),
          workspace.createFileSystemWatcher('**/atscript.config.{js,ts,mjs,mts,cjs,cts}'),
        ],
      },
    }

    client = new LanguageClient(
      'atscriptLangServer',
      'Atscript Language Server',
      serverOptions,
      clientOptions
    )
    client.start()

    workspace
      .findFiles(
        '**/*.as',
        '**/{node_modules,dist,build,out,cdk.out,.cdk.staging,coverage,.next,.nuxt,.turbo,.cache}/**'
      )
      .then(files => {
        client!.sendNotification('workspace/files', files.map(protocolUri))
      })

    context.subscriptions.push(client)
  }

  /** Starts the server unless the core is missing or outdated (reported here, once per folder). */
  function tryStart(): 'started' | 'missing' | 'outdated' {
    if (client) {
      return 'started'
    }
    const workspacePaths = getWorkspacePaths()
    const nodeModulesPath = resolveDependencies(deps, workspacePaths, extensionPath)
    if (!nodeModulesPath) {
      return 'missing'
    }
    const outdated = outdatedCore(nodeModulesPath)
    if (outdated) {
      if (!reportedOutdated.has(nodeModulesPath)) {
        reportedOutdated.add(nodeModulesPath)
        window.showWarningMessage(outdatedCoreMessage(outdated, path.dirname(nodeModulesPath)))
      }
      return 'outdated'
    }
    startLanguageServer(nodeModulesPath)
    return 'started'
  }

  function startOrRetry() {
    const state = tryStart()
    if (state === 'missing') {
      window.showWarningMessage(NOT_FOUND)
    }
    if (state !== 'started') {
      scheduleRetry()
    }
  }

  function scheduleRetry() {
    if (retryTimer) {
      return
    }
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      if (!client && tryStart() === 'started') {
        window.showInformationMessage('Atscript: Language server started successfully.')
      } else if (!client) {
        scheduleRetry()
      }
    }, RETRY_INTERVAL)
  }

  startOrRetry()

  context.subscriptions.push(
    commands.registerCommand('atscript.restartServer', async () => {
      window.showInformationMessage('Atscript: Restarting language server...')
      if (retryTimer) {
        clearTimeout(retryTimer)
        retryTimer = undefined
      }
      if (client) {
        await client.stop()
        client = undefined
      }
      // (asked for: an outdated core is told again)
      reportedOutdated.clear()
      startOrRetry()
    })
  )
}

export function deactivate(): Thenable<void> | undefined {
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = undefined
  }
  return client?.stop()
}
