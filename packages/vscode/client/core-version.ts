import * as fs from 'fs'
import * as path from 'path'

/**
 * The oldest `@atscript/core` the language server works with: it runs on the project's own copy.
 * Raise it, to the version being released, whenever the server uses new API of the core.
 */
export const MIN_CORE_VERSION = '0.2.48'

/** Whether version `a` (`major.minor.patch`, a pre-release tag ignored) is older than `b`. */
function isOlder(a: string, b: string): boolean {
  const [x, y] = [a, b].map(v => v.split(/[-+]/u)[0].split('.').map(Number))
  const i = x.findIndex((n, k) => n !== y[k])
  return i >= 0 && x[i] < y[i]
}

/**
 * The version of `@atscript/core` in `nodeModulesDir` when it is older than {@link
 * MIN_CORE_VERSION} (one whose package.json cannot be read is not judged).
 */
export function outdatedCore(nodeModulesDir: string): string | undefined {
  try {
    const file = path.join(nodeModulesDir, '@atscript/core/package.json')
    const { version } = JSON.parse(fs.readFileSync(file, 'utf-8')) as { version: string }
    return isOlder(version, MIN_CORE_VERSION) ? version : undefined
  } catch {
    return undefined
  }
}

/** What the extension tells about a project whose core is `version`, an outdated one. */
export function outdatedCoreMessage(version: string, folder: string): string {
  return `Atscript: this project has @atscript/core ${version} (${folder}). This extension needs ${MIN_CORE_VERSION} or newer: update the package. The language server starts within a minute after that, or run "Atscript: Restart Language Server".`
}
