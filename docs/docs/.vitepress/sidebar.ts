import type { DefaultTheme } from 'vitepress'

type Item = DefaultTheme.SidebarItem

/** Links of one section: `at('/plugin-development/')('Plugin Hooks', 'plugin-hooks')`. */
const at =
  (base: string) =>
  (text: string, page = ''): Item => ({ text, link: base + page })
const group = (text: string, ...items: Item[]): Item => ({ text, collapsed: false, items })

const ts = at('/packages/typescript/')
const mv = at('/packages/moost-validator/')
const code = at('/packages/vscode/')
const plugin = at('/plugin-development/')

export const sidebar: DefaultTheme.SidebarMulti = {
  '/packages/typescript/': [
    group(
      'Getting Started',
      ts('What is Atscript', 'what'),
      ts('Why Atscript', 'why-atscript'),
      ts('The Atscript Idea', 'idea'),
      ts('Quick Start', 'quick-start'),
      ts('Core Concepts')
    ),
    group(
      'Set Up',
      ts('Installation', 'installation'),
      ts('Set Up Your Bundler', 'build-setup'),
      ts('Next.js', 'nextjs'),
      ts('Publish a Library', 'library-builds'),
      ts('Test with .as Files', 'testing-fixtures')
    ),
    group(
      'Write Models',
      ts('Interfaces and Types', 'interfaces-types'),
      ts('Primitives', 'primitives'),
      ts('Exact Numbers', 'exact-numbers'),
      ts('Extend and Combine Types', 'combine-types'),
      ts('Reuse a Field', 'type-paths'),
      ts('Imports and Exports', 'imports-exports'),
      ts('Publish Models', 'publish-models')
    ),
    group(
      'Annotate',
      ts('Annotations', 'annotations'),
      ts('Annotate a Type from Another File', 'ad-hoc-annotations'),
      ts('Remove an Annotation', 'remove-annotations'),
      ts('Custom Annotations', 'custom-annotations'),
      ts('Custom Primitives', 'custom-primitives')
    ),
    group(
      'Validate',
      ts('Validate Data', 'validation'),
      ts('Errors and Messages', 'validation-errors'),
      ts('Convert and Clean Input', 'clean-input'),
      ts('Validator Plugins', 'validator-plugins'),
      ts('Compiled Validators', 'compiled-validators'),
      ts('Use a Model in Other Libraries', 'standard-schema'),
      mv('Validation in Moost')
    ),
    group(
      'Use the Model at Runtime',
      ts('Read Metadata', 'metadata-export'),
      ts('Walk a Type', 'walk-types'),
      ts('Default and Example Data', 'create-data'),
      ts('JSON Schema', 'json-schema'),
      ts('Schemas for LLM Tools', 'json-schema-llm'),
      ts('Read and Merge Schemas', 'json-schema-import'),
      ts('Send Types to a Client', 'serialization'),
      ts('Translate Texts', 'i18n')
    ),
    group(
      'Compare',
      ts('Atscript, Zod and class-validator', 'validation-comparison'),
      ts('Validation Benchmark', 'validation-benchmark')
    ),
    group(
      'Reference',
      ts('Annotations', 'annotations-reference'),
      ts('Primitives', 'primitives-reference'),
      ts('Merge Rules', 'merge-rules'),
      ts('Validation Rules', 'validation-rules'),
      ts('Validator', 'validation-reference'),
      ts('JSON Schema Mapping', 'json-schema-reference'),
      ts('Configuration', 'configuration'),
      ts('TypeScript Plugin Options', 'plugin-options'),
      ts('CLI', 'cli'),
      ts('Generated Files', 'code-generation'),
      ts('Runtime Types', 'type-definitions'),
      ts('API', 'api')
    ),
  ],

  '/packages/moost-validator/': [
    group(
      'Atscript in Moost',
      mv('Validation in Moost'),
      mv('Coercion Pipe', 'coercion-pipe'),
      mv('Error Handling', 'error-handling')
    ),
    group(
      'The Model',
      ts('Validate Data', 'validation'),
      ts('Validation Rules', 'validation-rules'),
      ts('Errors and Messages', 'validation-errors')
    ),
  ],

  '/packages/vscode/': [
    group(
      'VS Code',
      code('Install the Extension'),
      code('Features', 'features'),
      code('Configuration and Troubleshooting', 'configuration')
    ),
  ],

  '/plugin-development/': [
    group(
      'Plugin Development',
      plugin('Overview'),
      plugin('Custom Annotations', 'annotation-system'),
      plugin('Annotation Arguments', 'annotation-arguments'),
      plugin('What an Annotation Passes On', 'annotation-inheritance'),
      plugin('Check Where an Annotation Is Used', 'annotation-checks'),
      plugin('Completion and Navigation', 'editor-support'),
      plugin('Custom Primitives', 'primitives-type-tags')
    ),
    group(
      'Generate Files',
      plugin('Write a Code Generator', 'code-generation'),
      plugin('Generate .as Files', 'generate-models')
    ),
    group(
      'Finish',
      plugin('Test a Plugin', 'testing-plugins'),
      plugin('Use and Publish a Plugin', 'tooling-integration')
    ),
    group(
      'Reference',
      plugin('Plugin Hooks', 'plugin-hooks'),
      plugin('The Parsed Document', 'document-api'),
      plugin('Runtime Metadata', 'runtime-metadata')
    ),
    group(
      'Specifications',
      plugin('Validation', 'validation-spec'),
      plugin('Served Types', 'served-types-spec')
    ),
  ],
}
