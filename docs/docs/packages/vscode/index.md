# VS Code Extension

The extension shows errors in your `.as` files while you type, completes names, jumps to definitions, and writes the TypeScript types each time you save.

## Install

Search for **Atscript** in the Extensions view (`Ctrl+Shift+X`, on macOS `Cmd+Shift+X`) and install the extension by **moost**. Or install it from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=moost.atscript-as), or in a terminal:

```bash
code --install-extension moost.atscript-as
```

You need VS Code 1.80 or newer.

## Prepare the project

Colors work at once. Everything else needs `@atscript/core` in the project, because the extension checks your models with the same version that builds them:

```bash
npm install -D @atscript/core
npm install @atscript/typescript
```

To get the types on save, the config has to name the TypeScript plugin:

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
})
```

This is the same file that `asc` and the bundler use. If your project was set up with the [Quick Start](/packages/typescript/quick-start), it is all there.

::: warning Open the right folder
The extension looks for `@atscript/core` in the `node_modules` directly in the folder that you opened. A global installation is not found. In a monorepo, install it in the root too, or open the folder of the package.
:::

## Try it

Write a model with an error in it:

```atscript
// src/order.as
export interface Order {
    @meta.label 'Email'
    customer: strin.email
}
```

`strin` is underlined: `Unknown identifier "strin"`. Correct it to `string`, and save. The file `order.as.d.ts` appears, folded under `order.as` in the Explorer.

If nothing is underlined, see [Troubleshooting](./configuration#troubleshooting).

## Next steps

- [Features](./features): all that the extension does
- [Configuration and Troubleshooting](./configuration)
- [Completion and Navigation in Arguments](/plugin-development/editor-support): support for your own annotations
