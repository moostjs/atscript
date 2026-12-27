import { dropOptionalNulls, isAnnotatedType } from '@atscript/typescript/utils'
import { definePipeFn, TPipePriority } from 'moost'

/** Options of {@link dropNullsPipe}. */
export interface TDropNullsOptions {
  /** Param sources (`paramSource` metadata) the pipe works on. Default: `['MCP_INPUT']`. */
  sources?: string[]
}

/**
 * **dropNullsPipe** ─ Creates a Moost *pipe* for the input of the tools of AI assistants
 * (`@McpInput()`). Some assistants send `null` for an optional field that they leave out. The pipe
 * removes it before {@link validatorPipe} runs, so that `const { page = 1 } = input` works. A
 * field whose type names `null` keeps it.
 *
 * It leaves the body of a request alone: there, `null` can mean "clear this field".
 *
 * @example
 * ```ts
 * app.applyGlobalPipes(dropNullsPipe(), validatorPipe())
 * ```
 *
 * @param opts {@link TDropNullsOptions}.
 */
export const dropNullsPipe = (opts?: TDropNullsOptions) => {
  const sources = new Set(opts?.sources ?? ['MCP_INPUT'])
  return definePipeFn<any>((value, metas) => {
    const { type, paramSource } = metas?.targetMeta ?? {}
    return paramSource && sources.has(paramSource) && isAnnotatedType(type)
      ? dropOptionalNulls(type, value)
      : value
  }, TPipePriority.BEFORE_VALIDATE)
}
