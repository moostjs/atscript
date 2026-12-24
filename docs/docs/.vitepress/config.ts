import { readFileSync } from 'node:fs'

import { defineConfig } from 'vitepress'
import llmstxtPlugin from 'vitepress-plugin-llmstxt'

import { codeReaders } from './code-readers'

/** The shared snippets the pages include (`<!--@include: ../../_fragments/x.md-->`). */
const FRAGMENTS = new URL('../_fragments/', import.meta.url)

/**
 * `content` (a page's markdown source, as the llms files are built from) with its fragment
 * includes replaced by the fragments, as the rendered page shows them.
 */
const inlineFragments = (content: string) =>
  content.replace(
    /<!--@include:\s*(?:\.\.\/)*_fragments\/([\w.-]+\.md)\s*-->/gu,
    (_, file: string) => readFileSync(new URL(file, FRAGMENTS), 'utf8').trim()
  )

const DESCRIPTION =
  'Define your data once, in an .as file: TypeScript and Java types, validation, database tables, REST endpoints, forms and tables come from it.'

const atscriptGrammar = {
  name: 'atscript',
  scopeName: 'source.atscript',
  fileTypes: ['atscript', 'as'],
  patterns: [
    { include: '#annotation-with-args' },
    { include: '#annotations' },
    { include: '#comments' },
    { include: '#strings' },
    { include: '#property-names' },
    { include: '#import-statement' },
    { include: '#keywords' },
    { include: '#numbers' },
    { include: '#operators' },
    { include: '#punctuation' },
    { include: '#global-types' },
  ],
  repository: {
    'comments': {
      patterns: [
        {
          name: 'comment.line.double-slash.atscript',
          match: '//.*$',
        },
        {
          name: 'comment.block.atscript',
          begin: '/\\*',
          end: '\\*/',
          patterns: [
            {
              match: '\\*\\/',
              name: 'invalid.illegal.stray.end-of-comment.atscript',
            },
          ],
        },
      ],
    },

    'strings': {
      patterns: [
        {
          match: '\'([^\']*)\'|"([^"]*)"',
          name: 'string.quoted.atscript',
        },
      ],
    },

    'import-statement': {
      patterns: [
        {
          name: 'meta.import.statement',
          begin: '(?<![A-Za-z0-9_$])\\bimport\\b(?!\\s*[:=])',
          beginCaptures: {
            '0': {
              name: 'keyword.control.import.atscript',
            },
          },
          end: '(?=;|$)',
          patterns: [
            {
              match: '\\bfrom\\b',
              name: 'keyword.control.from.atscript',
            },
            {
              begin: '\\{',
              beginCaptures: {
                '0': {
                  name: 'punctuation.section.braces',
                },
              },
              end: '\\}',
              endCaptures: {
                '0': {
                  name: 'punctuation.section.braces',
                },
              },
              patterns: [
                {
                  name: 'entity.name.type.atscript',
                  match: '\\b[A-Za-z_$][A-Za-z0-9_$]*\\b',
                },
              ],
            },
            {
              match: '\'([^\']*)\'|"([^"]*)"',
              name: 'string.quoted.import.atscript',
            },
          ],
        },
      ],
    },

    'keywords': {
      patterns: [
        {
          match: '(?<![A-Za-z0-9_$])\\bexport\\b(?!\\s*[:=])',
          name: 'keyword.control.export.atscript',
        },
        {
          match: '(\\b(?:type|interface)\\b)\\s+([A-Za-z_][A-Za-z0-9_]*)',
          captures: {
            '1': {
              name: 'storage.type.atscript',
            },
            '2': {
              name: 'entity.name.type.atscript',
            },
          },
        },
        {
          match:
            '(\\bannotate\\b)\\s+([A-Za-z_][A-Za-z0-9_]*)(?:\\s+(as)\\s+([A-Za-z_][A-Za-z0-9_]*))?',
          captures: {
            '1': {
              name: 'storage.type.atscript',
            },
            '2': {
              name: 'entity.name.type.atscript',
            },
            '3': {
              name: 'keyword.control.as.atscript',
            },
            '4': {
              name: 'entity.name.type.atscript',
            },
          },
        },
      ],
    },

    'numbers': {
      patterns: [
        {
          name: 'constant.numeric.atscript',
          match: '\\b\\d+(\\.\\d+)?\\b',
        },
      ],
    },

    'operators': {
      patterns: [
        {
          name: 'keyword.operator.atscript',
          match: '[|&=?]',
        },
      ],
    },

    'annotations': {
      patterns: [
        {
          name: 'keyword.control.at-rule.atscript',
          match: '@[A-Za-z0-9_.]+',
        },
      ],
    },

    'annotation-with-args': {
      patterns: [
        {
          begin: '(@[A-Za-z0-9_.]+)',
          beginCaptures: {
            '1': {
              name: 'keyword.control.at-rule.atscript',
            },
          },
          end: '(?=$|\\n|\\r|;)',
          patterns: [
            {
              name: 'constant.numeric.atscript',
              match: '\\b\\d+(\\.\\d+)?\\b',
            },
            {
              name: 'string.quoted.single.atscript',
              begin: "'",
              end: "(?:'|\\n)",
              patterns: [
                {
                  match: '\\\\.',
                  name: 'constant.character.escape.atscript',
                },
              ],
            },
            {
              name: 'string.quoted.double.atscript',
              begin: '"',
              end: '(?:"|\\n)',
              patterns: [
                {
                  match: '\\\\.',
                  name: 'constant.character.escape.atscript',
                },
              ],
            },
            {
              name: 'constant.language.boolean.atscript',
              match: '\\b(?:true|false|undefined|null)\\b',
            },
          ],
        },
      ],
    },

    'punctuation': {
      patterns: [
        {
          name: 'punctuation.separator.comma.atscript',
          match: ',',
        },
        {
          name: 'punctuation.terminator.statement.atscript',
          match: ';',
        },
        {
          name: 'punctuation.separator.key-value.atscript',
          match: ':',
        },
        {
          name: 'punctuation.section.parens.begin.atscript',
          match: '\\(',
        },
        {
          name: 'punctuation.section.parens.end.atscript',
          match: '\\)',
        },
        {
          name: 'punctuation.section.braces.begin.atscript',
          match: '\\{',
        },
        {
          name: 'punctuation.section.braces.end.atscript',
          match: '\\}',
        },
        {
          name: 'punctuation.section.brackets.begin.atscript',
          match: '\\[',
        },
        {
          name: 'punctuation.section.brackets.end.atscript',
          match: '\\]',
        },
      ],
    },

    'global-types': {
      patterns: [
        {
          name: 'support.type.primitive.atscript',
          match:
            '\\b(?:number|string|boolean|void|undefined|null|never|any|unknown|bigint|symbol)\\b(?!\\s*:)',
        },
        {
          name: 'support.type.semantic.atscript',
          match: '\\b(string|number|boolean|mongo)\\.(\\w+)\\b',
          captures: {
            '1': {
              name: 'support.type.primitive.atscript',
            },
            '2': {
              name: 'support.type.semantic.atscript',
            },
          },
        },
      ],
    },

    'property-names': {
      patterns: [
        {
          name: 'variable.other.property.atscript',
          match: '\\b([A-Za-z_$][A-Za-z0-9_$]*)\\b(?=\\s*:)',
        },
        {
          name: 'variable.other.property.optional.atscript',
          match: '\\b([A-Za-z_$][A-Za-z0-9_$]*)\\b(?=\\?\\s*:)',
        },
      ],
    },
  },
}

export default defineConfig({
  sitemap: { hostname: 'https://atscript.dev' },
  // One address per page for search engines: the same as in the sitemap.
  transformHead: ({ pageData }) => {
    if (pageData.isNotFound) {
      return []
    }
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const url = `https://atscript.dev/${path}`
    // (what a link to the page shows elsewhere)
    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: pageData.title || 'Atscript' }],
      ['meta', { property: 'og:description', content: pageData.description || DESCRIPTION }],
    ]
  },

  title: 'Atscript',
  description: DESCRIPTION,
  lang: 'en-US',
  lastUpdated: true,
  cleanUrls: true,
  // (shared snippets, included by the pages: not pages of their own)
  srcExclude: ['_fragments/**'],

  vite: {
    plugins: [
      llmstxtPlugin({
        hostname: 'atscript.dev',
        // (it lists the markdown files itself: the fragments excluded as in `srcExclude`, their
        // content inlined where the pages include them)
        ignore: ['**/_fragments/**'],
        transform: ({ page }) => ({ ...page, content: inlineFragments(page.content) }),
      }),
    ],
  },

  head: [
    ['link', { rel: 'icon', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#471aec' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'Atscript' }],
    ['script', { async: '', src: 'https://scripts.simpleanalyticscdn.com/latest.js' }],
  ],

  markdown: {
    theme: { light: 'github-light', dark: 'github-dark' },
    lineNumbers: true,
    codeTransformers: [codeReaders],
    languages: ['typescript', 'javascript', 'json', 'bash', 'python', 'go', atscriptGrammar as any],
  },

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'Atscript',

    nav: [
      { text: 'TypeScript', link: '/packages/typescript/' },
      { text: 'Java', link: 'https://java.atscript.dev/' },
      { text: 'VS Code', link: '/packages/vscode/' },
      { text: 'Plugins', link: '/plugin-development/' },
      {
        text: 'Ecosystem',
        items: [
          { text: 'Overview', link: '/roadmap' },
          { text: 'Atscript for Java', link: 'https://java.atscript.dev/' },
          { text: 'Atscript DB', link: 'https://db.atscript.dev/' },
          { text: 'Atscript UI', link: 'https://ui.atscript.dev/' },
          { text: 'Atscript OData', link: 'https://odata.atscript.dev/' },
          { text: 'Moost', link: 'https://moost.org/' },
          { text: 'Moost Validator', link: '/packages/moost-validator/' },
          { text: 'Aooth', link: 'https://aooth.moost.org/' },
        ],
      },
    ],

    sidebar: {
      '/packages/typescript/': [
        {
          text: 'Get Started',
          items: [
            { text: 'Overview', link: '/packages/typescript/' },
            { text: 'Why Atscript?', link: '/packages/typescript/why-atscript' },
            { text: 'Quick Start', link: '/packages/typescript/quick-start' },
            { text: 'Build Setup', link: '/packages/typescript/build-setup' },
          ],
        },
        {
          text: 'Core Guides',
          items: [
            { text: 'Interfaces & Types', link: '/packages/typescript/interfaces-types' },
            { text: 'Imports & Exports', link: '/packages/typescript/imports-exports' },
            { text: 'Primitives', link: '/packages/typescript/primitives' },
            { text: 'Annotations Guide', link: '/packages/typescript/annotations' },
            { text: 'Validation Guide', link: '/packages/typescript/validation' },
            { text: 'Compiled Validators', link: '/packages/typescript/compiled-validators' },
            { text: 'Metadata', link: '/packages/typescript/metadata-export' },
            { text: 'JSON Schema', link: '/packages/typescript/json-schema' },
            { text: 'Serialization', link: '/packages/typescript/serialization' },
            { text: 'Translating Texts (i18n)', link: '/packages/typescript/i18n' },
          ],
        },
        {
          text: 'Setup & Tooling',
          items: [
            { text: 'Installation', link: '/packages/typescript/installation' },
            { text: 'Configuration', link: '/packages/typescript/configuration' },
            { text: 'CLI', link: '/packages/typescript/cli' },
            { text: 'Testing Fixtures', link: '/packages/typescript/testing-fixtures' },
          ],
        },
        {
          text: 'Reference & Advanced',
          items: [
            {
              text: 'Atscript Validation vs Others',
              link: '/packages/typescript/validation-comparison',
            },
            { text: 'Ad-hoc Annotations', link: '/packages/typescript/ad-hoc-annotations' },
            { text: 'Annotations Reference', link: '/packages/typescript/annotations-reference' },
            { text: 'Validation Reference', link: '/packages/typescript/validation-reference' },
            { text: 'Type Definitions', link: '/packages/typescript/type-definitions' },
            { text: 'Code Generation', link: '/packages/typescript/code-generation' },
            { text: 'Custom Primitives', link: '/packages/typescript/custom-primitives' },
            { text: 'Custom Annotations', link: '/packages/typescript/custom-annotations' },
          ],
        },
      ],

      '/packages/moost-validator/': [
        {
          text: 'Start Here',
          items: [
            { text: 'Overview', link: '/packages/moost-validator/' },
            {
              text: 'Why Atscript In Moost?',
              link: '/packages/moost-validator/why-atscript-validation',
            },
            { text: 'Validation Pipe', link: '/packages/moost-validator/validation-pipe' },
            { text: 'Coercion Pipe', link: '/packages/moost-validator/coercion-pipe' },
            { text: 'Error Handling', link: '/packages/moost-validator/error-handling' },
          ],
        },
      ],

      '/packages/vscode/': [
        {
          text: 'VSCode Extension',
          items: [
            { text: 'Overview', link: '/packages/vscode/' },
            { text: 'Installation', link: '/packages/vscode/installation' },
            { text: 'Features', link: '/packages/vscode/features' },
            { text: 'Configuration', link: '/packages/vscode/configuration' },
          ],
        },
      ],

      '/plugin-development/': [
        {
          text: 'Start Here',
          items: [
            { text: 'Overview', link: '/plugin-development/' },
            { text: 'Custom Annotations', link: '/plugin-development/annotation-system' },
            { text: 'Custom Primitives', link: '/plugin-development/primitives-type-tags' },
          ],
        },
        {
          text: 'Build Plugins',
          items: [
            { text: 'Building a Code Generator', link: '/plugin-development/code-generation' },
            { text: 'Testing Plugins', link: '/plugin-development/testing-plugins' },
            {
              text: 'VSCode & Build Integration',
              link: '/plugin-development/tooling-integration',
            },
          ],
        },
        {
          text: 'Reference & Internals',
          items: [
            { text: 'Plugin Architecture', link: '/plugin-development/architecture' },
            { text: 'Plugin Hooks Reference', link: '/plugin-development/plugin-hooks' },
            { text: 'Runtime Metadata', link: '/plugin-development/runtime-metadata' },
            {
              text: 'Validation Specification',
              link: '/plugin-development/validation-spec',
            },
            {
              text: 'Served Types Specification',
              link: '/plugin-development/served-types-spec',
            },
          ],
        },
      ],
    },

    socialLinks: [{ icon: 'github', link: 'https://github.com/moostjs/atscript' }],

    search: {
      provider: 'local',
    },

    editLink: {
      pattern: 'https://github.com/moostjs/atscript/edit/main/docs/docs/:path',
      text: 'Edit this page on GitHub',
    },

    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2025-present Artem Maltsev',
    },
  },
})
