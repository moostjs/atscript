/**
 * The runtime of the generated modules, with every read of another type's def recorded
 * (declaration-order tests): `.ref(…)`, `.type(…)` and `$alias(…)` put the def their target has
 * at that moment into the node they build. A def is built in place, so one read before its
 * class's chain ran is filled in later; one that is replaced after the read (an alias class's, a
 * shell's of an `annotate` block) leaves the reader with the old def.
 */
import {
  defineAnnotatedType as define,
  type TAnnotatedTypeHandle,
  type TAtscriptAnnotatedType,
} from '../runtime/annotated-type'
import { $alias as alias, $ft } from '../runtime/blocks'

// oxlint-disable-next-line import/export
export * from '../utils'

export interface TProbedRead {
  target: TAtscriptAnnotatedType
  /** The path below the target (`[]`: the target itself). */
  chain: string[]
  /** The def the reader got. */
  def: TAtscriptAnnotatedType['type']
}

export const probedReads: TProbedRead[] = []

// oxlint-disable-next-line import/export
export function defineAnnotatedType(...args: Parameters<typeof define>): ReturnType<typeof define> {
  const handle = define(...args)
  const { ref, type } = handle
  // (a read that throws — its target not built yet — is no read: `$q` runs the statement again)
  handle.ref = function (this: TAnnotatedTypeHandle, target, chain = []) {
    const out = ref.call(this, target, chain.length > 0 ? chain : undefined)
    probedReads.push({ target, chain, def: this.$type.type })
    return out
  }
  handle.type = function (this: TAnnotatedTypeHandle, target) {
    const out = type.call(this, target)
    probedReads.push({ target, chain: [], def: this.$type.type })
    return out
  }
  return handle
}

// oxlint-disable-next-line import/export
export const $alias: typeof alias = (node, target, chain) => {
  const out = alias(node, target, chain)
  probedReads.push({
    target: target as TAtscriptAnnotatedType,
    chain: chain ?? [],
    def: out.type,
  })
  return out
}

/** The recorded reads whose def is not what their target holds now, or was never built. */
export function staleReads(): string[] {
  const out: string[] = []
  for (const { target, chain, def } of probedReads) {
    const name = [target.id ?? '?', ...chain].join('.')
    if ((def as { kind?: string }).kind === undefined) {
      out.push(`${name} (never built)`)
    } else if ($ft(target, ...chain).type !== def) {
      out.push(`${name} (replaced afterwards)`)
    }
  }
  return out
}
