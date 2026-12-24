# CLI

`asc` is the Atscript compiler. It checks your `.as` files and writes the TypeScript and JavaScript files for them. It comes with `@atscript/typescript`.

```bash
npx asc -f dts,js
```

`asc` reads the [configuration file](/packages/typescript/configuration) and compiles all models that it names. You can start it in any folder of the project: the result is the same.

## Options

| Option | Meaning |
|---|---|
| `-f`, `--format <format>` | what to write: `dts` for types, `js` for the running code, `dts,js` for both. Without it, the [`format`](/packages/typescript/configuration#options) of the configuration counts, and without that `dts` |
| `-c`, `--config <path>` | use this configuration file. Without it, `asc` looks for one in the current folder and above |
| `--noEmit` | only check, write nothing |
| `--skipDiag` | write files even if some models have errors |
| `--help` | show the options. There is no short form: `asc -h` starts a build |

An option that `asc` does not know is ignored, without a warning.

## What it writes

For `src/order.as`:

| Format | File |
|---|---|
| `dts` | `src/order.as.d.ts`, and one `src/atscript.d.ts` for the whole project |
| `js` | `src/order.as.js` |

With [`outDir`](/packages/typescript/configuration#options) the files of the models go to another folder; `atscript.d.ts` stays in `rootDir`. [Generated Files](/packages/typescript/code-generation) explains what is inside.

## Errors

If one model has an error, `asc` writes nothing at all. The files of the last good run stay as they are, so a program that uses them keeps working:

```text
[atscript][Error] Unknown identifier "strin"
in file:///…/src/order.as:2:8

Found 1 error
Nothing emitted — previous outputs were left untouched. Fix the errors above, or pass --skipDiag to emit anyway.
```

Warnings never stop the output.

With `--skipDiag`, `asc` does not look for errors first and writes every file that it can. It names the files that it cannot write (`not written: …`). Of such a file, the version of the last good run may still be there.

## Exit codes

| Code | When |
|---|---|
| `0` | everything is written, or `--noEmit` found no errors. Warnings do not count |
| `1` | a model has an error, the file named with `-c` does not exist, a configuration file cannot be loaded, or `--skipDiag` could not write a file |

If no plugin knows the format you ask for, `asc` warns `Nothing written for format "xyz"`, but the exit code is `0`.

## Common commands

```bash
npx asc                # types only
npx asc -f dts,js      # types and running code, for Node.js without a bundler
npx asc --noEmit       # check all models, for example in CI
```

The usual scripts in `package.json`:

```json
{
  "scripts": {
    "types": "asc -f dts",
    "typecheck": "asc -f dts && tsc --noEmit"
  }
}
```

### After each change

`asc` runs once and does not watch files. While you work, the [VS Code extension](/packages/vscode/) writes the `.d.ts` file each time you save a model, and a [bundler plugin](/packages/typescript/build-setup) compiles the rest. Without them, let a watcher start `asc`:

```bash
npx chokidar-cli "src/**/*.as" -c "asc -f dts,js"
```

## `asc db sync`

This command brings the tables of a database in line with your models. It needs Atscript DB, and is described there: [`asc db sync`](https://db.atscript.dev/sync/cli).

## Next steps

- [Configuration](/packages/typescript/configuration): which files are compiled, and with which plugins
- [Installation](/packages/typescript/installation): types in CI, and what to commit
