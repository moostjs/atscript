/*
 * The `@atscript/typescript/utils` entry: the runtime and type helpers generated modules and
 * their consumers import, and the global `decimal` type every generated `.d.ts` names (each one
 * imports this entry). The global is declared in this file only: the package's other `.d.ts`
 * entries reach the helpers (`utils-exports.ts`) through the realm runtime's types, and a second
 * declaration of it would be a `Duplicate identifier` error.
 */
export * from './utils-exports'

declare global {
  /**
   * Atscript's `decimal`: an exact decimal number kept as its text (`"12.50"`). Generated
   * `.d.ts` files write a `decimal` field as `decimal`.
   */
  type decimal = string
}
