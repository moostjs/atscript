# Configuration and Troubleshooting

The extension has no settings of its own. It reads the `atscript.config` file of your project, the same one that `asc` and the bundler use. All options are in [Configuration](/packages/typescript/configuration).

## Which config is used

For each `.as` file the extension looks in its folder, then in the folder above, and so on, for `atscript.config` with the ending `.js`, `.mjs`, `.cjs`, `.ts`, `.mts` or `.cts`. The nearest one counts, so the packages of a monorepo can have different ones. In one folder, a JavaScript file goes before a TypeScript file.

Without a config, only the built-in annotations and types are known, and nothing is written on save.

## When a change is seen {#config-reloading}

| You changed | To see it |
| --- | --- |
| the config, or you added or deleted one | nothing to do |
| a file that a `.ts`, `.mts` or `.cts` config imports by a relative path | save the config again |
| a file that a `.js`, `.mjs` or `.cjs` config imports by a relative path | run "Atscript: Restart Language Server" |
| a plugin package | build or install it, then run "Atscript: Restart Language Server" |

You find the command in the Command Palette (`Ctrl+Shift+P`, on macOS `Cmd+Shift+P`).

## What it changes in VS Code

The extension changes three defaults:

- Generated files are folded in the Explorer: `explorer.fileNesting.enabled` is on, for files of all kinds.
- `*.as.d.ts` is folded under its `*.as` file, by `explorer.fileNesting.patterns`.
- Semantic highlighting is on in `.as` files. It makes fields without data grey and italic.

Your own settings win over them. To switch both off:

```json
{
  "explorer.fileNesting.enabled": false,
  "[atscript]": {
    "editor.semanticHighlighting.enabled": false
  }
}
```

## Troubleshooting

### Only colors, no errors and no completion

- **"`@atscript/core` not found in project"**: install it with `npm install -D @atscript/core`, in the folder that you opened. A global installation, or one in a subfolder, is not found. The extension looks again every 60 seconds.
- **A message that names two versions**: `@atscript/core` is too old for the extension. Update all `@atscript/*` packages together.
- **Neither message**: run "Atscript: Restart Language Server" and look into the Output panel, under "Atscript Language Server".

If you opened several folders in one window, the first `@atscript/core` that is found serves all of them.

### "Unknown annotation" for an annotation of a plugin

The config was not loaded, or it is not the one that you expect. When a config has an error, the extension works without it, and writes the reason once to the Output panel, under "Atscript Language Server". It tries again when you save the config. If a package was missing, install it, then save the config.

`npx asc --noEmit` in a terminal shows the same problem.

### No `.d.ts` file after saving

The config needs `plugins: [ts()]`: see [Prepare the project](./#prepare-the-project).

### TypeScript does not know an annotation

`metadata.get('api.path')` is an error, though the model is fine: run `npx asc -f dts`, which writes [`atscript.d.ts`](./features#auto-d-ts-generation).
