# Plugin Hooks

A plugin is an object with a `name` and any of eight hooks. Most plugins need one or two of them.

```ts
import { createAtscriptPlugin } from '@atscript/core'

export const myPlugin = () =>
  createAtscriptPlugin({
    name: 'my-plugin',
    render(doc, format) {
      return undefined
    },
  })
```

The name must be unique in the config. Of two plugins with one name, `config()` runs only for the first; the other hooks run for both.

## All hooks in order

| Hook | Runs | For | What counts when several plugins answer |
| --- | --- | --- | --- |
| [`config(config)`](#config) | once, when the config is loaded | adding annotations and primitives | [the first plugin](#which-plugin-wins) |
| [`buildStart(config)`](#buildstart) | at the start of a build | writing `.as` files from another source | all run |
| [`resolve(id)`](#resolve) | before a file is opened, and for an import that is not a path | aliases, virtual files | each gets the answer of the one before; the last answer |
| [`load(id)`](#load) | when a file is read | virtual files | the first that returns text |
| [`onDocument(doc)`](#ondocument) | each time a file was parsed | changing the document | all run |
| [`diagnostics(doc)`](#diagnostics) | each time the errors of a file are computed | errors and warnings of your own | all messages |
| [`render(doc, format)`](#render) | per file and format | output files | all files |
| [`buildEnd(output, format, repo)`](#buildend) | after the last file, per format | one file for the whole project | all run |

Plugins run in the order of the `plugins` list. Every hook but `diagnostics()` may be `async`, and the next plugin waits for it.

## Who calls which hook

| | `asc` | Bundler plugin | Editor |
| --- | --- | --- | --- |
| `config`, `resolve`, `load`, `onDocument`, `diagnostics` | yes | yes | yes. The text of an open file comes from the editor, not from `load` |
| `buildStart` | yes | every build and rebuild, start of the dev server | never |
| `render` | the formats of `-f`, else [`DEFAULT_FORMAT`](./tooling-integration#choose-a-format) | `js`, and `dts` in a build of declarations | `DEFAULT_FORMAT`, for the file you save |
| `buildEnd` | yes | never | never |

In your own code, `build()` from `@atscript/core` runs the hooks up to `diagnostics`; `generate()` and `write()` of its result run `render` and `buildEnd`. See [Test a Plugin](./testing-plugins).

## `config()` {#config}

```ts
config?(config: TAtscriptConfig): TAtscriptConfig | undefined | Promise<TAtscriptConfig | undefined>
```

Returns what the plugin adds to the config: `annotations`, `primitives`, `unknownAnnotation`, `generated`. It gets the config as it is at that moment: that of the user, the plugins before this one and the defaults. Its `rootDir` is absolute.

```ts
import { AnnotationSpec, createAtscriptPlugin } from '@atscript/core'

export const geoPlugin = () =>
  createAtscriptPlugin({
    name: 'geo',
    config: () => ({
      primitives: {
        geo: {
          extensions: {
            latitude: { type: 'number', annotations: { 'expect.min': -90, 'expect.max': 90 } },
          },
        },
      },
      annotations: {
        geo: {
          system: new AnnotationSpec({
            description: 'Name of the coordinate system',
            nodeType: ['interface'],
            argument: { name: 'name', type: 'string' },
          }),
        },
      },
    }),
  })
```

### Which plugin wins {#which-plugin-wins}

The results are put together key by key, at every depth. When a key is set more than once, the first of these wins:

1. the config file of the user,
2. the plugins, in the order of the list,
3. the defaults of Atscript.

Lists such as `generated` are joined. Put your annotations and primitives under a namespace of your own (`geo.…`), so that no other plugin sets the same key.

## `buildStart()` {#buildstart}

```ts
buildStart?(config: TAtscriptConfig & { rootDir: string }): void | Promise<void>
```

Runs after every `config()` and before Atscript looks for `.as` files, with the final config. An error stops the build. [Generate `.as` Files](./generate-models) has an example and the rules.

## `resolve()` {#resolve}

```ts
resolve?(id: string): string | undefined | Promise<string | undefined>
```

It is called with one of two things:

- **An import that is not a path**, as it was written: `@models/user`, `virtual:types`. Return an absolute path or a file URL, with or without `.as`. Another name is looked up as a package. A relative import (`./user`) never comes here.
- **The file URL of a file that is opened.** Return `undefined` to leave it.

```ts
import path from 'node:path'
import { createAtscriptPlugin } from '@atscript/core'

export const aliasPlugin = (models: string) =>
  createAtscriptPlugin({
    name: 'alias',
    resolve: id => (id.startsWith('@models/') ? path.join(models, id.slice(8)) : undefined),
  })
```

::: warning
The generated `.js` and `.d.ts` files keep the import as it was written. Set the same alias in your bundler (`resolve.alias` in Vite) and in `paths` of your `tsconfig.json`.
:::

## `load()` {#load}

```ts
load?(id: string): string | undefined | Promise<string | undefined>
```

Returns the text of a file that is not on disk. The first plugin that returns a string wins; without one the file is read. `id` is a file URL. Compare its end, or turn it into a path with `fileUriToPath(id)`:

```ts
import { createAtscriptPlugin, fileUriToPath } from '@atscript/core'

export const rolesPlugin = (file: string, roles: string[]) =>
  createAtscriptPlugin({
    name: 'roles',
    resolve: id => (id === 'virtual:roles' ? file : undefined),
    load(id) {
      if (fileUriToPath(id) === file) {
        return `export type Role = ${roles.map(role => `'${role}'`).join(' | ')}`
      }
    },
  })
```

## `onDocument()` {#ondocument}

```ts
onDocument?(doc: AtscriptDoc): void | Promise<void>
```

Runs after a file was parsed, and again after each change of its text. It is the place to change the document, for example to add a field:

```ts
import { createAtscriptPlugin, isInterface, isStructure } from '@atscript/core'

export const fullNamePlugin = () =>
  createAtscriptPlugin({
    name: 'full-name',
    onDocument(doc) {
      for (const node of doc.nodes.filter(isInterface)) {
        const struct = node.getDefinition()
        if (isStructure(struct) && struct.props.has('firstName') && struct.props.has('lastName')) {
          struct.addVirtualProp({ name: 'fullName', type: 'string', documentation: 'First and last name' })
        }
      }
    },
  })
```

To add fields where an annotation is written, use its [`modify`](./annotation-checks) instead. Do not report problems here: the hook does not run again when another file changes.

## `diagnostics()` {#diagnostics}

```ts
diagnostics?(doc: AtscriptDoc): TMessages | undefined
```

Returns errors and warnings for a file, for what the [`validate` of an annotation](./annotation-checks) cannot see: a field that lacks an annotation, or a rule about several declarations.

```ts
import { createAtscriptPlugin, isInterface } from '@atscript/core'

export const labelsPlugin = () =>
  createAtscriptPlugin({
    name: 'labels',
    diagnostics: doc =>
      doc.nodes.filter(isInterface).flatMap(node =>
        [...node.props.values()]
          .filter(prop => !doc.fieldAnnotations(prop)?.some(a => a.name === 'meta.label'))
          .map(prop => ({
            severity: 2, // 1 error, 2 warning, 3 info, 4 hint
            message: `"${prop.id}" has no @meta.label`,
            range: prop.token('identifier')!.range,
          }))
      ),
  })
```

- The messages appear with those of Atscript: in `asc`, in the bundler and in the editor. An error stops the build.
- It runs when the imports are there, and again after a change of the file, of a file that it imports, or of an `annotate` block. So it may ask about types of other files.
- It must not be `async`, must be fast and must not change the document.
- `range` is a place in `doc`. Take the token where the user can fix the problem.
- When the hook throws, the file gets the error `Plugin "labels" failed to report diagnostics: …` at its first line, and the other messages stay.

A larger example is in [Check Where an Annotation Is Used](./annotation-checks).

## `render()` {#render}

```ts
render?(
  doc: AtscriptDoc,
  format: string,
  options?: TAtscriptRenderOptions
): TPluginOutput[] | undefined | Promise<TPluginOutput[] | undefined>
```

Returns the files for one `.as` file, each as `{ fileName, content }`. Return `undefined` or an empty list for a format that is not yours. It runs for every file of the build, not for files that are only imported. [Write a Code Generator](./code-generation) explains it step by step.

`options` is for the TypeScript plugin. If your plugin calls the `render` of another plugin, pass it on.

::: warning
A bundler takes the first file that any plugin returns for the format `js` and uses it as the module. Answer `js` only when you mean to replace the output of the TypeScript plugin.
:::

## `buildEnd()` {#buildend}

```ts
buildEnd?(output: TOutput[], format: string, repo: AtscriptRepo): void | Promise<void>
```

Runs after the last `render()`, once per format, and not at all when the build has no `.as` file. `output` holds the files of all plugins. Change them, or add one:

```ts
import path from 'node:path'
import { createAtscriptPlugin } from '@atscript/core'

export const indexPlugin = () =>
  createAtscriptPlugin({
    name: 'index',
    buildEnd(output, format, repo) {
      if (format !== 'markdown') {
        return
      }
      const files = output.map(file => path.relative(repo.root, file.target)).sort()
      const fileName = 'models.md'
      output.push({
        fileName,
        content: files.map(file => `- [${file}](${file})\n`).join(''),
        source: '',
        target: path.join(repo.root, fileName),
      })
    },
  })
```

| Field of an output | |
| --- | --- |
| `fileName`, `content` | what `render()` returned |
| `source` | the path of the `.as` file |
| `target` | the absolute path that is written. An output with an empty `target` is not written |

`repo` answers questions about the whole project: see [The repo](./document-api#repo).

## Next steps

- [The Parsed Document](./document-api): what you can ask `doc`
- [Test a Plugin](./testing-plugins)
- [Use and Publish a Plugin](./tooling-integration)
