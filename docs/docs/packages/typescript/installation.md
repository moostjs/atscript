# Installation

For a first try, take the [Quick Start](/packages/typescript/quick-start). This page is for adding Atscript to a project that you already have. For Java and Spring Boot, see [Setup](https://java.atscript.dev/guide/setup) in the Java documentation.

## Packages

You need Node.js 20.19 or newer (with Node.js 22: 22.12 or newer).

::: code-group

```bash [npm]
npm install @atscript/typescript
npm install -D @atscript/core
```

```bash [pnpm]
pnpm add @atscript/typescript
pnpm add -D @atscript/core
```

```bash [yarn]
yarn add @atscript/typescript
yarn add -D @atscript/core
```

```bash [bun]
bun add @atscript/typescript
bun add -D @atscript/core
```

:::

| Package | What it does |
|---|---|
| `@atscript/typescript` | the output for TypeScript, the compiler `asc`, and the code that your app uses at runtime |
| `@atscript/core` | reads `.as` files. The generated code does not need it, so it is a dev dependency. See the exception below |
| [`unplugin-atscript`](/packages/typescript/build-setup) | lets Vite, webpack, Rollup, esbuild and other bundlers import `.as` files |
| [`@atscript/moost-validator`](/packages/moost-validator/) | checks the requests of a [Moost](https://moost.org/moost/what) app |

::: warning When `@atscript/core` is needed at runtime
[Atscript DB](https://db.atscript.dev/guide/setup) and `@atscript/moost-wf` of [Atscript UI](https://ui.atscript.dev/api/moost-wf) load a small part of it, and so does your own code if it imports from `@atscript/typescript` instead of `@atscript/typescript/utils`. Install it without `-D` then. Otherwise it is missing in production, and the app stops with `Cannot find package '@atscript/core'`.
:::

Then create an [`atscript.config.js`](/packages/typescript/configuration). If you use a bundler, [set it up](/packages/typescript/build-setup) too.

## TypeScript settings

```json
// tsconfig.json
{
  "compilerOptions": {
    "module": "esnext",
    "moduleResolution": "bundler",
    "strict": true
  },
  "include": ["src"]
}
```

- **`moduleResolution: "bundler"`** lets TypeScript find the types of `./order.as`.
- **With `nodenext`**, for code that Node.js runs without a bundler, import `./order.as.js` instead, and set [`moduleExtension: '.as.js'`](/packages/typescript/plugin-options#moduleextension).
- **`include`** must cover the generated `.d.ts` files, also `atscript.d.ts`. Without that file TypeScript reports `Cannot find name 'AtscriptMetadata'`.

## Editor {#vscode-extension-recommended}

Install the [Atscript extension](/packages/vscode/) for VS Code. It shows errors and completes names while you type, and writes the `.d.ts` file each time you save a model.

An assistant that writes code for you can learn Atscript from our skill: `npx skills add moostjs/atscript`.

## Types in CI

The `.d.ts` files come from the VS Code extension or from `asc -f dts`. A bundler does not write them. So run `asc` before `tsc`, for example with a script in `package.json`:

```json
{
  "scripts": {
    "typecheck": "asc -f dts && tsc --noEmit"
  }
}
```

If a model has an error, `asc` ends with exit code 1, and the types are not checked.

## What to commit

Commit the `.as` files and `atscript.config.js`. Everything else can be generated again, so you can leave it out of git:

```text
# .gitignore
*.as.d.ts
*.as.js
atscript.d.ts
```

After a fresh clone, your editor shows errors at the imports of `.as` files until `npx asc -f dts` has run once.

## Next steps

- [Set Up Your Bundler](/packages/typescript/build-setup)
- [Configuration](/packages/typescript/configuration): folders, file patterns, plugins
- [CLI](/packages/typescript/cli): all options of `asc`
