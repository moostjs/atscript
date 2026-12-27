/**
 * Annotation keys the validator pre-check reads, per kind of checked value — shared by the
 * interpreted pre-check (validator-fast-check.ts) and the compiled checks (compiled-check/).
 */
import type { TAtscriptAnnotatedType, TAtscriptTypeObject } from './annotated-type'

/** The format of a `decimal` value (a string). `@atscript/core` has a copy: keep them in step. */
export const DECIMAL_RE = /^[+-]?\d+(\.\d+)?$/

/**
 * The format of a `long` value (a string): `0`, or an integer with no `+` and no leading zeros,
 * of at most 19 digits. The int64 range is checked by {@link isLongText}.
 */
export const LONG_RE = /^(?:0|-?[1-9]\d{0,18})$/

/**
 * Whether `text` is a `long` value: the canonical text of a signed 64-bit integer (`0` or
 * `-?[1-9]\d*`, from -9223372036854775808 to 9223372036854775807; no `+`, no leading zeros,
 * no `-0`). `@atscript/core` checks `value` annotation arguments with a copy (and a copy of the
 * `LONG_FORMAT` message's rule): keep them in step.
 */
export function isLongText(text: string): boolean {
  if (!LONG_RE.test(text)) {
    return false
  }
  const negative = text[0] === '-'
  if (text.length < (negative ? 20 : 19)) {
    return true
  }
  // (19 digits: compared as text — texts of the same length order as their values)
  return negative ? text <= '-9223372036854775808' : text <= '9223372036854775807'
}

/** Annotations of a string node, in check order. */
export const STRING_KEYS = [
  'meta.required',
  'expect.minLength',
  'expect.maxLength',
  'expect.pattern',
] as const

/** Annotations of a number node, in check order. */
export const NUMBER_KEYS = [
  'expect.int',
  'expect.min',
  'expect.max',
  'expect.exclusiveMin',
  'expect.exclusiveMax',
] as const

/** Annotations of a boolean node. */
export const BOOLEAN_KEYS = ['meta.required'] as const

/** Annotations of an array node, in check order. */
export const ARRAY_KEYS = [
  'expect.minLength',
  'expect.maxLength',
  'expect.array.uniqueItems',
] as const

/** Annotations of an object node (before its props). */
export const OBJECT_KEYS = ['expect.minKeys', 'expect.maxKeys', 'expect.unknownProps'] as const

/**
 * Every annotation key the validator pre-check reads. The order is the bit order of
 * compiled-check layouts: changing it changes the layout format.
 */
export const VALIDATOR_KEYS = [
  'meta.required',
  'expect.minLength',
  'expect.maxLength',
  'expect.pattern',
  'expect.int',
  'expect.min',
  'expect.max',
  'expect.exclusiveMin',
  'expect.exclusiveMax',
  'expect.array.uniqueItems',
  'expect.minKeys',
  'expect.maxKeys',
  'expect.unknownProps',
] as const

/**
 * The number a length / bound annotation compares with: the annotation is either the number
 * itself or an object carrying it in `field` (`{ length }`, `{ minValue }`, …).
 */
export function boundOf<T extends object, K extends keyof T>(
  m: number | T,
  field: K
): number | T[K] {
  return typeof m === 'number' ? m : m[field]
}

/** The props of array item type `of` (an object) marked `@expect.array.key`, in order. */
export function arrayKeyProps(of: TAtscriptAnnotatedType | undefined): string[] {
  const out: string[] = []
  if (of?.type.kind === 'object') {
    for (const [key, prop] of (of.type as TAtscriptTypeObject<string>).props) {
      if (prop.metadata.get('expect.array.key')) {
        out.push(key)
      }
    }
  }
  return out
}
