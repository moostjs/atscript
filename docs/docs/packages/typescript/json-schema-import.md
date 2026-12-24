# Read and Merge Schemas

`fromJsonSchema()` makes an Atscript type from a JSON Schema that somebody else wrote, so you can check data with it. `mergeJsonSchemas()` goes the other way: it writes several of your models into one set of schemas, for example for an OpenAPI document.

## Check data with a foreign schema

```ts
// src/shipment.ts
import { fromJsonSchema } from '@atscript/typescript/utils'

// Normally you read this from a file or from the other system
const schema = {
  type: 'object',
  properties: {
    parcel: { type: 'string', minLength: 8 },
    weight: { type: 'number', minimum: 0 },
    note: { type: 'string' },
  },
  required: ['parcel', 'weight'],
}

export const Shipment = fromJsonSchema(schema)

const validator = Shipment.validator({ unknownProps: 'ignore' })

validator.validate({ parcel: 'AB', weight: 3, carrier: 'X' }, true) // false
validator.errors[0].message // 'Expected minimum length of 8 characters, got 2 characters'
```

`Shipment` works like a generated model: you can [read its metadata](/packages/typescript/metadata-export), [walk through it](/packages/typescript/walk-types) or [send it to a client](/packages/typescript/serialization). Two things are different:

- **TypeScript does not know the shape of the data.** After a successful check, cast it to a type of your own.
- **Unknown keys are refused by default**, also where the schema allows them. JSON Schema accepts them unless it says `additionalProperties: false`. `unknownProps: 'ignore'` gives you the behaviour of JSON Schema.

## What is read

| In the schema | In the type |
|---|---|
| `type`, also a list such as `["string", "null"]` | the type, or a union |
| `integer` | `number` with `@expect.int` |
| `properties`, `required` | the fields; those not in `required` are optional |
| `patternProperties` | [dynamic keys](/packages/typescript/interfaces-types) |
| `items` | a list; if `items` is itself a list: a tuple |
| `const`, `enum` | a literal, a union of literals |
| `anyOf`, `oneOf` | a union |
| `allOf` | every part must accept the value |
| `minLength`, `maxLength`, `pattern` | `@expect.minLength`, `@expect.maxLength`, `@expect.pattern` |
| `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum` | `@expect.min`, `@expect.max`, `@expect.exclusiveMin`, `@expect.exclusiveMax` |
| `minItems`, `maxItems`, `uniqueItems` | `@expect.minLength`, `@expect.maxLength`, `@expect.array.uniqueItems` |
| `minProperties`, `maxProperties` | `@expect.minKeys`, `@expect.maxKeys` |
| `title`, `description` | `@meta.label`, `@meta.description` |
| `$ref` to `$defs` or `definitions` of the same schema | the type it names, also if it refers to itself |

`exclusiveMinimum: true` next to `minimum`, the way of older schemas, works too.

## What is not read

The function does not warn about any of these. The type then accepts more or less than the schema, so look through a foreign schema before you rely on it.

| In the schema | Result |
|---|---|
| no `type`, only `properties` | **every value is accepted**. Add `type: 'object'` |
| `format`, `multipleOf`, `not`, `if` / `then` / `else` | not checked |
| `default` | not filled in |
| `additionalProperties` with a schema | not checked. The validator option `unknownProps` decides about these keys |
| `prefixItems` | a list that accepts any items. Write the tuple as a list in `items` |
| `nullable: true` (OpenAPI 3.0) | `null` is refused. Write `type: ['string', 'null']` |
| an optional field | also accepts `null`, as [every optional field](/packages/typescript/interfaces-types) in Atscript does |
| `allOf` with objects | each part refuses the keys of the others, unless you validate with `unknownProps: 'ignore'` |

These two throw an error:

- `Unresolvable $ref: …`: the reference leads out of the schema, to a URL or to `#/components/schemas/…` of an OpenAPI document. Put the types that it names into `$defs` first, and change the references to `#/$defs/…`.
- `Circular $ref: …`: a reference leads back to itself without an object or a list in between.

A schema that you read and write again with [`buildJsonSchema()`](/packages/typescript/json-schema) means the same only within these limits, and it may look different. An optional `{ type: 'string' }` comes back as `{ type: ['string', 'null'] }`, and the names in `$defs` change.

## Merge the schemas of several models

Two models often use the same type. `mergeJsonSchemas()` writes each shared type once:

```atscript
// src/orders.as
export interface Address {
    street: string
    city: string
}

export interface Order {
    product: string
    shipTo: Address
}

export interface Invoice {
    total: decimal
    billTo: Address
}
```

```ts
// src/openapi.ts
import { mergeJsonSchemas } from '@atscript/typescript/utils'
import { Invoice, Order } from './orders.as'

const { schemas, $defs } = mergeJsonSchemas([Order, Invoice])

Object.keys(schemas) // ['Order', 'Invoice']
Object.keys($defs) // ['Address']
schemas.Order.properties.shipTo // { $ref: '#/$defs/Address' }
```

- The second argument takes the [options of `buildJsonSchema()`](/packages/typescript/json-schema#options): `mergeJsonSchemas(types, { closed: true })`.
- If two different types have the same name, the second one gets a number, such as `Address_1`, and the references to it change with it.
- Every type in the list needs a name. All types from `.as` files have one. For a type that you built in code, [set it yourself](/packages/typescript/json-schema#names-for-types-built-in-code), or you get an error.

### Put them into an OpenAPI document

OpenAPI keeps its types under `components.schemas`, so the references must point there:

```ts
// src/openapi-components.ts
import { mergeJsonSchemas } from '@atscript/typescript/utils'
import { Invoice, Order } from './orders.as'

const { schemas, $defs } = mergeJsonSchemas([Order, Invoice])

const text = JSON.stringify({ ...$defs, ...schemas })
export const components = {
  schemas: JSON.parse(text.replaceAll('#/$defs/', '#/components/schemas/')),
}
```

In a Moost app, [`@moostjs/swagger`](https://moost.org/swagger/) makes the whole document for you.

## Next steps

- [JSON Schema](/packages/typescript/json-schema): make a schema from a model
- [JSON Schema Mapping](/packages/typescript/json-schema-reference): what becomes of each type and annotation
