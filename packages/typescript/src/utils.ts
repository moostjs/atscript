/*
 * The `@atscript/typescript/utils` entry: the runtime and type helpers generated modules and
 * their consumers import, and the global `decimal` and `long` types every generated `.d.ts` names
 * (each one imports this entry). The globals are declared in this file only: the package's other
 * `.d.ts` entries reach the helpers (`utils-exports.ts`) through the realm runtime's types, and a
 * second declaration of one would be a `Duplicate identifier` error.
 */
export * from './utils-exports'

declare global {
  /**
   * Atscript's `decimal`: an exact decimal number kept as its text (`"12.50"`). Generated
   * `.d.ts` files write a `decimal` field as `decimal`. A plain string is assignable to it and it
   * is usable as a string; the type-only `__exactNumeric` marker (never set) lets typed queries
   * tell an exact number from a plain `string` (`sum` / `avg` take it).
   */
  type decimal = string & { readonly __exactNumeric?: true }

  /**
   * Atscript's `long`: a signed 64-bit integer kept as its text (`"9007199254740993"`, `0` or
   * `-?[1-9]\d*` within -2^63 … 2^63-1). Generated `.d.ts` files write a `long` field as `long`.
   * A plain string is assignable to it and it is usable as a string; the type-only
   * `__exactNumeric` marker (never set) lets typed queries tell an exact number from a plain
   * `string` (`sum` / `avg` take it).
   */
  type long = string & { readonly __exactNumeric?: true }
}
