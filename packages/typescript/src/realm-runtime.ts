// The runtime of a build-time realm (see `codegen/realm.ts`): bundled as one IIFE
// (`dist/realm-runtime.js`, global name `__atscriptRealm`) that each realm evaluates afresh, so
// every realm has its own runtime instance (registries, WeakMaps, epochs).
// (the `utils` entry's exports, without the global types it declares, see `utils.ts`)
export * from './utils-exports'
export { compiledCheckRegistrations } from './codegen/validation-model'
// (the build's load check tells a statement waiting from one failing, see `Realm`)
export { isWait } from './runtime/blocks'
