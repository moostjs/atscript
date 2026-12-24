import { DEFAULT_FORMAT } from '@atscript/core'

/** The formats of an `asc` run: those of `-f js,dts` (else of the config's
 * `format`), each once, else the plugins' default one. */
export function parseFormats(option: string | undefined): string[] {
  const names = (option ?? '')
    .split(',')
    .map(name => name.trim())
    .filter(Boolean)
  return names.length > 0 ? [...new Set(names)] : [DEFAULT_FORMAT]
}
