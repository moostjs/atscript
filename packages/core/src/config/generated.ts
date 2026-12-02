import path from 'node:path'

import { Minimatch } from 'minimatch'

/**
 * Whether a file (an absolute path) is matched by the config's `generated` globs: each relative
 * to `rootDir`, or absolute; `undefined` without any.
 */
export function generatedMatcher(
  patterns: string[] | undefined,
  rootDir: string
): ((file: string) => boolean) | undefined {
  if (!patterns?.length) {
    return undefined
  }
  // (each glob made relative to `rootDir`, which never becomes glob syntax itself; a leading `!`
  // or `#` is literal, as `glob` reads `include`)
  const matchers = patterns.map(
    p =>
      new Minimatch(path.relative(rootDir, path.resolve(rootDir, p)).split(path.sep).join('/'), {
        nonegate: true,
        nocomment: true,
      })
  )
  // (minimatch reads `\` in a Windows path as a separator)
  return file => matchers.some(m => m.match(path.relative(rootDir, file)))
}
