# What is Atscript

Atscript is a small language for describing data. You write down once, in an `.as` file, which fields your data has, what is allowed in them and how they are called. From this file your code gets a TypeScript type, a validator, and a description of the data that it can read while it runs.

## One file

```atscript
// src/order.as
export interface Order {
    @meta.label 'Email'
    customer: string.email

    @expect.min 1
    quantity: number.int

    note?: string
}
```

It reads like a TypeScript interface, with two additions:

- **Semantic types** say more than "a string": `string.email` is a string that must look like an email address.
- **Annotations**, the lines with `@`, add a fact to the field below them: a rule, a label, or anything else.

In TypeScript you import the model from its file:

```ts
// src/save-order.ts
import { Order } from './order.as'

const validator = Order.validator()

export function saveOrder(data: unknown) {
  if (!validator.validate(data, true)) return validator.errors
  return `Order for ${data.customer}` // data is an Order here
}

export const label = Order.type.props.get('customer')?.metadata.get('meta.label') // 'Email'
```

`Order` is a type and an object at the same time. TypeScript uses the type, and your running code uses the object.

To try it, follow the [Quick Start](/packages/typescript/quick-start). What belongs in a model, and what does not, is on one page: [The Atscript Idea](/packages/typescript/idea).

## What you get from a model

- **TypeScript types** for your code
- **A validator** that checks data and says what is wrong with it ([Validate Data](/packages/typescript/validation))
- **Labels, rules and notes** that your code can read, for example to build a form ([Read Metadata](/packages/typescript/metadata-export))
- **JSON Schema**, for example for an OpenAPI document or a language model ([JSON Schema](/packages/typescript/json-schema))

## What it is not

- **Not a replacement for TypeScript.** An `.as` file describes data and nothing else. Functions, classes and generic types stay in your `.ts` files.
- **Not a database layer and not a form library.** The projects below make tables and forms from the same models.
- **Not a service that runs beside your app.** The models become ordinary `.js` and `.d.ts` files when you build.

## Projects that read the same models

| Project | What it makes of a model |
|---|---|
| [Atscript DB](https://db.atscript.dev/guide/what) | tables in SQLite, PostgreSQL, MySQL, MariaDB, SQL Server or MongoDB, and REST endpoints for them |
| [Atscript UI](https://ui.atscript.dev/guide/what) | forms and tables for Vue and React |
| [Atscript for Java](https://java.atscript.dev/guide/) | Java records, validation and endpoints for Spring Boot |
| [Atscript OData](https://odata.atscript.dev/guide/) | the other way round: it makes models from an existing OData service |
| [Moost](https://moost.org/validation/) | a server framework that checks requests with your models |

You need none of them to use Atscript.

## See a whole application

The Teahouse demo is the back office of a small tea trader, made from a few `.as` files: tables, forms, users, roles, and an order that waits for an approval. You start it with `npm install` and `npm run dev`. There is one [with Vue](https://github.com/moostjs/atscript-vue-demo) and one [with React](https://github.com/moostjs/atscript-react-demo).
