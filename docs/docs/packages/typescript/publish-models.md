# Publish Models

You can put your models into an npm package, so that several apps share them. The package needs three files for each model: the `.as` source for other models, the `.d.ts` file for TypeScript, and the `.js` file for running code.

## The package

```text
models/
  src/
    address.as
    customer.as        imports ./address
  atscript.config.js
  package.json
```

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  outDir: '../dist', // counted from rootDir
  plugins: [ts({ moduleExtension: '.as.js' })],
})
```

`moduleExtension` makes the generated files import each other by their real names, `./address.as.js`. Without it, Node.js cannot load a model that imports another one.

This is `package.json`:

```json
{
  "name": "@my-org/models",
  "version": "1.0.0",
  "type": "module",
  "files": ["src", "dist"],
  "exports": {
    "./*.as": {
      "atscript": "./src/*.as",
      "types": "./dist/*.as.d.ts",
      "import": "./dist/*.as.js"
    }
  },
  "scripts": {
    "prepublishOnly": "asc -f dts,js"
  },
  "dependencies": {
    "@atscript/typescript": "^0.2.0"
  },
  "devDependencies": {
    "@atscript/core": "^0.2.0"
  }
}
```

| Entry | Who reads it |
|---|---|
| `atscript` | the Atscript compiler and the VS Code extension, when a model of the app imports yours |
| `types` | TypeScript |
| `import` | the bundler or Node.js |

## Use it in an app

```atscript
// src/order.as
import { Customer } from '@my-org/models/customer'

export interface Order {
    customer: Customer
}
```

```ts
// src/app.ts
import { Customer } from '@my-org/models/customer.as'

Customer.validator().validate({ email: 'ada@example.com' })
```

The app needs no settings for this. To change a label or add a rule to `Customer`, the app can [annotate it from its own files](/packages/typescript/ad-hoc-annotations).

If the models are tables of Atscript DB, the app also [names the package for the sync](https://db.atscript.dev/sync/configuration#packaged-models), which creates the tables.

## Common mistakes

- **Only the `.as` files are published.** Atscript finds them even without `exports`, and a bundler compiles them. But TypeScript has no types for them. An interface that extends such a model then loses the inherited fields, and `skipLibCheck: true` hides the reason. Always publish the `.d.ts` files.
- **`exports` with another extension.** `asc` writes `customer.as.js`, not `.as.mjs`.
- **A custom primitive without its plugin.** If your models use a [primitive of your own](/packages/typescript/custom-primitives), such as `string.iban`, every app needs the plugin that defines it. Without it, the compiler warns at the import: `"@my-org/models/customer" uses types that this project does not define: string.iban`.

## Next steps

- [Publish a Library](/packages/typescript/library-builds): a package whose TypeScript code uses models
- [Configuration](/packages/typescript/configuration): `rootDir`, `outDir` and file patterns
