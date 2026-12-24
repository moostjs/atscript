# Next.js

Next.js has two bundlers. With webpack you import `.as` files directly. Turbopack, the default, cannot read them, so there you generate JavaScript first.

| | webpack | Turbopack |
|---|---|---|
| Start Next.js with | `--webpack` | nothing |
| You import | `../models/order.as` | `../generated/order.as` |
| After a change of a model | nothing to do | run `asc` again |

Take webpack if you change models often, and Turbopack if your app depends on it.

Install the packages. `unplugin-atscript` is only for webpack:

```bash
npm install @atscript/typescript
npm install -D @atscript/core unplugin-atscript
```

Name the configuration file `atscript.config.mjs`. A Next.js app usually has no `"type": "module"` in its `package.json`, so Node.js would read a `.js` file as CommonJS.

The examples use this model:

```atscript
// models/order.as
export interface Order {
    @meta.label 'Email'
    customer: string.email
}
```

## With webpack

```js
// atscript.config.mjs
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'models',
  plugins: [ts()],
})
```

```js
// next.config.mjs
import atscript from 'unplugin-atscript/webpack'

export default {
  webpack(config) {
    config.plugins.push(atscript())
    return config
  },
}
```

```json
{
  "scripts": {
    "dev": "asc -f dts && next dev --webpack",
    "build": "asc -f dts && next build --webpack"
  }
}
```

`asc -f dts` writes the types. `next build` checks them, and stops if they are missing.

```tsx
// app/page.tsx
import { Order } from '../models/order.as'

export default function Page() {
  const label = Order.type.props.get('customer')?.metadata.get('meta.label')
  return <p>{label}</p>
}
```

## With Turbopack

Here `asc` writes the types and the JavaScript into a folder of their own, and `unplugin-atscript` is not needed:

```js
// atscript.config.mjs
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'models',
  outDir: '../generated', // counted from rootDir
  plugins: [ts()],
})
```

```json
{
  "scripts": {
    "models": "asc -f dts,js",
    "dev": "npm run models && next dev",
    "build": "npm run models && next build"
  }
}
```

Import from the new folder:

```tsx
// app/page.tsx
import { Order } from '../generated/order.as'

export default function Page() {
  const label = Order.type.props.get('customer')?.metadata.get('meta.label')
  return <p>{label}</p>
}
```

After each change of a model, run `npm run models`.

::: warning Keep the generated files apart from the models
If `order.as.js` lies next to `order.as`, Turbopack takes the `.as` file and stops with `Unknown module type`.
:::

You can leave the folder `generated` out of git, because each build makes it again.

## Next steps

- [CLI](/packages/typescript/cli): all options of `asc`
- [Set Up Your Bundler](/packages/typescript/build-setup): the options of the webpack plugin
- [Atscript UI with Next.js](https://ui.atscript.dev/guide/nextjs): forms from your models
