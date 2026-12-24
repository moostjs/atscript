# Use and Publish a Plugin

A plugin in the config file works in three places without further set-up: in `asc`, in the bundler and in the editor. This page says what each of them asks your plugin for, how to try a change, and what a published package needs.

## In a project

Add it to the config. The order matters only when two plugins set [the same key](./plugin-hooks#which-plugin-wins):

```ts
// atscript.config.ts
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'
import { dictionaryPlugin } from './plugins/dictionary'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts(), dictionaryPlugin()],
})
```

After a change of annotations or primitives run `npx asc` once. It writes `atscript.d.ts`, from which TypeScript knows the names and values of all annotations; saving in the editor does not write it.

## Choose a format {#choose-a-format}

`render()` is called with the name of a format. Who asks for which:

| | Formats | What happens to your files |
| --- | --- | --- |
| `asc` | `DEFAULT_FORMAT` | written |
| `asc -f markdown` | `markdown` | written |
| The editor, when you save | `DEFAULT_FORMAT` | those of the saved file are written |
| Vite and other bundlers | `js`, and `dts` when they bundle declarations | the first file of the first plugin that answers is the module. All others are ignored |

`DEFAULT_FORMAT` means "what you need while you work". Give your format a name, and answer the default too when that is right:

```ts
import { createAtscriptPlugin, DEFAULT_FORMAT } from '@atscript/core'

export const typesPlugin = () =>
  createAtscriptPlugin({
    name: 'types',
    render(doc, format) {
      if (format === 'types' || format === DEFAULT_FORMAT) {
        return [{ fileName: `${doc.name}.types.txt`, content: String(doc.nodes.length) }]
      }
    },
  })
```

- **Answer `DEFAULT_FORMAT`** for files that other code needs at once, such as type declarations.
- **Do not answer it** for output that is slow, large or needed rarely. People get it with `asc -f <name>`.
- **Files next to the module** come from `asc`, not from the bundler. Files that must be there before a build are written in [`buildStart()`](./generate-models), which the bundler does call.

When nobody answers a format, `asc` warns `Nothing written for format "markdown": …` and exits with 0. The other flags are in the [CLI reference](/packages/typescript/cli), the bundlers in [Set up Your Bundler](/packages/typescript/build-setup).

## Try a change in the editor

The editor loads the config, with your plugin, when it opens the first `.as` file.

| You changed | To see it |
| --- | --- |
| the config file | nothing to do |
| a plugin file that a `.ts` config imports by a relative path | save the config file again |
| a plugin file that a `.js` config imports, or a plugin package | build the package, then run "Atscript: Restart Language Server" |

Completion, hover, errors and the output on save then use the new code. When a config cannot be loaded, the editor works without your plugin; the reason is in the Output panel, under "Atscript Language Server". `npx asc --noEmit` shows the same errors in a terminal and writes nothing.

## Publish it

```json
{
  "name": "atscript-plugin-dictionary",
  "version": "1.0.0",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  },
  "files": ["dist"],
  "peerDependencies": {
    "@atscript/core": ">=0.2.0"
  }
}
```

- **`@atscript/core` is a peer dependency.** The app and your plugin must use the same copy.
- **Offer `import` and `require`.** A config file can be in either format.
- **Export a function that creates the plugin**, also when it takes no options.
- **Do no work in that function:** no reading of files, no generating. It also runs in the editor, where nobody started a build and `rootDir` is not known. Use [`config()`](./plugin-hooks#config) and [`buildStart()`](./plugin-hooks#buildstart).
- **Give every annotation and argument a `description`.** It is the text that people see in the editor.
- **Say in the README** which annotations, primitives and formats the plugin adds.

A plugin that also ships code for the running app, such as a validator, should do that from a second entry (`atscript-plugin-dictionary/runtime`). `@atscript/core` is the compiler and does not belong in a browser bundle.

## Next steps

- [Test a Plugin](./testing-plugins)
- [Plugin Hooks](./plugin-hooks): who calls which hook
- [Configuration](/packages/typescript/configuration)
