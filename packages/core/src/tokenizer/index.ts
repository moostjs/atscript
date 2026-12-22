import { printTree } from '@prostojs/parser'

import type { TCommentSpan, TUnclosed } from './tokens'
import { extractTokens, root } from './tokens'

export type { TCommentSpan, TUnclosed } from './tokens'

/**
 * Lexes `source`; comment spans are collected into `comments`, blocks and comments that run to the
 * end of the source with no closing delimiter into `unclosed`, when given.
 */
export function tokenize(
  source: string,
  debug = false,
  comments?: TCommentSpan[],
  unclosed?: TUnclosed[]
) {
  const result = root.parse(source)
  if (debug) {
    console.log(printTree(result))
  }
  return extractTokens(result, comments, unclosed && { source, found: unclosed })
}
