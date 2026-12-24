# Quick Start

You describe an order in an `.as` file, check data against it, and see what happens when something is wrong. It takes about five minutes.

You need Node.js 22.18 or newer, because the example runs a TypeScript file directly. For Java and Spring Boot, see the [Java Quick Start](https://java.atscript.dev/guide/quick-start).

## 1. Create a project

```bash
mkdir my-shop
cd my-shop
npm init -y
npm pkg set type=module
npm install @atscript/typescript
npm install -D @atscript/core typescript
```

Create two files in this folder. The first one tells Atscript where your models are, the second one is for TypeScript:

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
})
```

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "es2022",
    "module": "esnext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

## 2. Write a model

```atscript
// src/order.as
export interface Order {
    @meta.label 'Email'
    customer: string.email

    @meta.label 'Product'
    @expect.minLength 2
    product: string

    @meta.label 'Quantity'
    @expect.min 1
    quantity: number.int

    note?: string
}
```

- `string.email` and `number.int` are types with a rule: an email address, a whole number.
- `@expect.min 1` is a rule too: the quantity must be 1 or more.
- `@meta.label` is not checked. It is a text for people, which your code can read.
- `note?` may be missing.

## 3. Generate the code

`asc` is the Atscript compiler:

```bash
npx asc -f dts,js
```

It writes three files into `src`:

| File | For |
|---|---|
| `order.as.js` | your running code: the validator and the labels |
| `order.as.d.ts` | TypeScript: the type `Order` |
| `atscript.d.ts` | TypeScript: the names of all annotations |

Do not edit them. Run the command again after each change of a model.

## 4. Use the model

```ts
// src/check.ts
import { Order } from './order.as.js'

const validator = Order.validator()

function check(data: unknown) {
  if (validator.validate(data, true)) {
    console.log(`${data.customer} orders ${data.quantity} x ${data.product}`)
  } else {
    for (const error of validator.errors) console.log(`${error.path}: ${error.message}`)
  }
}

const order: Order = { customer: 'ada@example.com', product: 'Green tea', quantity: 2 }
check(order)
check({ customer: 'ada', product: 'T', quantity: 0 })

const customer = Order.type.props.get('customer')
console.log(customer?.metadata.get('meta.label'))
```

```bash
node src/check.ts
```

```text
ada@example.com orders 2 x Green tea
customer: Invalid email format.
product: Expected minimum length of 2 characters, got 1 characters
quantity: Expected minimum 1, got 0
Email
```

`Order` is used twice here: as a type (`const order: Order`), and as an object that has the validator and the labels. After a successful check, TypeScript knows that `data` is an `Order`.

The import names the generated file, `./order.as.js`, because Node.js runs this code directly.

## 5. Make a mistake

In the code: change `quantity: 2` to `quantity: '2'` and run `npx tsc`.

```text
src/check.ts:14:75 - error TS2322: Type 'string' is not assignable to type 'number'.
```

In the model: change `string.email` to `string.emal` and run `npx asc -f dts,js`.

```text
[atscript][Error] Unknown member "emal"
in file:///…/my-shop/src/order.as:4:22
```

As long as a model has an error, `asc` writes nothing: the files of the last good run stay as they are.

## Next steps

- [Set Up Your Bundler](/packages/typescript/build-setup): with Vite or another bundler you import `./order.as`, and generate no `.js` files.
- [Installation](/packages/typescript/installation): the VS Code extension, and what to do in CI.
- [Core Concepts](/packages/typescript/): the words that this documentation uses.
- [Interfaces and Types](/packages/typescript/interfaces-types): everything you can write into a model.

::: tip Without a bundler
Does one of your models import another one? Then Node.js needs one more [setting](/packages/typescript/plugin-options#moduleextension): `ts({ moduleExtension: '.as.js' })`.
:::
