# Generate `.as` Files

A plugin can write `.as` files from another source: an OpenAPI document, a database schema, protobuf definitions. Atscript then compiles them like files that you wrote yourself, and your own models can import them. The plugin of [Atscript OData](https://odata.atscript.dev/guide/generating-models) works this way: it makes models from the description of an OData service.

Do this in the hook `buildStart()`. It runs at the start of a build, before Atscript looks for `.as` files.

```ts
// plugins/schema.ts
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createAtscriptPlugin } from '@atscript/core'
import { toAtscript } from './to-atscript'

export const schemaPlugin = (options: { source: string; output: string }) =>
  createAtscriptPlugin({
    name: 'schema',

    config: () => ({ generated: [options.output] }),

    buildStart(config) {
      const source = readFileSync(path.resolve(config.rootDir, options.source), 'utf8')
      writeIfChanged(path.resolve(config.rootDir, options.output), toAtscript(source))
    },
  })

let count = 0

function writeIfChanged(file: string, content: string) {
  let old: string | undefined
  try {
    old = readFileSync(file, 'utf8')
  } catch {
    // the first run: there is no file yet
  }
  if (old !== content) {
    const temporary = `${file}.${process.pid}.${count++}.tmp`
    writeFileSync(temporary, content)
    renameSync(temporary, file)
  }
}
```

`toAtscript()` is your part: it turns the source into the text of an `.as` file. For a small JSON description it can be as short as this:

```ts
// plugins/to-atscript.ts
export function toAtscript(json: string): string {
  const models = JSON.parse(json) as Record<string, Record<string, string>>
  return Object.entries(models)
    .map(([name, fields]) => {
      const lines = Object.entries(fields).map(([field, type]) => `    ${field}: ${type}`)
      return `export interface ${name} {\n${lines.join('\n')}\n}\n`
    })
    .join('\n')
}
```

```ts
// atscript.config.ts
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'
import { schemaPlugin } from './plugins/schema'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts(), schemaPlugin({ source: 'api.json', output: 'api.as' })],
})
```

`config.rootDir` is an absolute path. Resolve the paths in your options against it, as above.

## Rules

- **Write a file only when its content changed.** The hook runs again for every build and every rebuild in watch mode. A file that is written each time starts the next rebuild, and that never ends.
- **Write to another file first and rename it.** Several builds can run at the same time, and none of them may read half a file.
- **Keep it fast.** It runs before every build and every start of the dev server. When the source is large or on another machine, skip the work if it did not change since the last run.
- **Name your files in `generated`.** Return them from `config()`, as patterns relative to `rootDir` or as absolute paths. They are added to the [`generated`](/packages/typescript/configuration#generated) entries of the user. Without it, somebody who adds annotations to a generated type with an `annotate` block gets a warning about a missing import that they cannot fix.
- **Do the work in the hook, not in the function that creates the plugin.** That function also runs in the editor, where nobody asked for a build.

An error that the hook throws stops the build.

## Who runs it

| | When |
| --- | --- |
| `asc`, `asc db sync`, `build()` | once, before the `.as` files are collected |
| Vite and other bundlers | at the start of every build and rebuild, and when the dev server starts |
| The editor | never. It reads the files that the last build left |

So after a change of the source run `asc` once, or restart the dev server. The editor and a running dev server then see the new `.as` files.

## Next steps

- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations): add labels and rules to a generated type without editing it
- [Test the generated files](./testing-plugins#test-generated-models)
- [Plugin Hooks](./plugin-hooks#buildstart)
