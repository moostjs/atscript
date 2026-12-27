# JSON Schema Mapping

What [`buildJsonSchema()`](/packages/typescript/json-schema) writes for each type and annotation, and where a schema and the validator do not agree. For the other direction, see [Read and Merge Schemas](/packages/typescript/json-schema-import).

## Types

| In the model | In the schema |
|---|---|
| `string`, `number`, `boolean`, `null` | `{ "type": "string" }` and so on |
| `number.int`, or `@expect.int` | `{ "type": "integer" }` |
| `decimal` | `{ "type": "string", "pattern": "^[+-]?\\d+(\\.\\d+)?$" }` |
| `long` | `{ "type": "string", "pattern": "^(?:0\|-?[1-9]\\d{0,18})$" }` |
| `string.email` and other formats | `"type": "string"` with the `pattern` that the validator uses |
| a literal: `'card'` | `{ "const": "card", "type": "string" }` |
| `'open' \| 'sent'` | `{ "type": "string", "enum": ["open", "sent"] }` |
| `'open' \| null` | `{ "type": ["string", "null"], "enum": ["open", null] }` |
| any other union | `anyOf`, or `oneOf` with a [`discriminator`](/packages/typescript/json-schema#unions-of-objects) |
| `T[]` | `{ "type": "array", "items": … }` |
| `[A, B]` | `"items": [A, B]` with `"additionalItems": false`, `"minItems": 2`, `"maxItems": 2` |
| an object | `properties`, and `required` with all fields that are not optional |
| a named object inside another type | `{ "$ref": "#/$defs/Address" }` |
| an optional field | also accepts `null`: `{ "type": ["string", "null"] }`, or `anyOf` with `{ "type": "null" }`. Not with `@meta.required` |
| dynamic keys: `[*]: T`, `[/^x-/]: T` | `patternProperties`. The pattern leaves out the names of the other fields |
| `unknown` | `{}`: every value |
| `never`, left where [two types do not fit together](/packages/typescript/merge-rules#never) | `{ "not": {} }`: no value |
| `phantom` | left out |

Tuples have the form of JSON Schema draft-07. A tool that accepts only draft 2020-12, as OpenAPI 3.1 does, refuses them.

## Annotations

| Annotation | In the schema |
|---|---|
| `@meta.label` | `title` |
| `@meta.description` | `description` |
| `@meta.default` | `default`, as a value of the field: `@meta.default '20'` on a `number` gives `"default": 20` |
| `@ui.literalLabel` with a description | [a line at the end of `description`](#described-values) |
| `@meta.required`, or `string.required`, on a text | `"minLength": 1` and `"pattern": "\\S"`: at least one character that is not white space |
| `@meta.required`, or `boolean.required`, on a boolean | `"const": true` |
| `@expect.minLength`, `@expect.maxLength` | `minLength`, `maxLength` for a text; `minItems`, `maxItems` for a list |
| `@expect.min`, `@expect.max` | `minimum`, `maximum` |
| `@expect.exclusiveMin`, `@expect.exclusiveMax` | `exclusiveMinimum`, `exclusiveMaximum` |
| `@expect.pattern` | `pattern`. Several of them become an `allOf` with one `pattern` each |
| `@expect.minKeys`, `@expect.maxKeys` | `minProperties`, `maxProperties` |
| `@expect.unknownProps` | [`additionalProperties`](#unknown-fields) |
| `@expect.array.uniqueItems` | `"uniqueItems": true`, unless the items have [key fields](/packages/typescript/validation-rules) |

- On a field that may be `null`, a rule goes to the member that it belongs to: `@expect.max 10` on `number | null` gives `{ "anyOf": [{ "type": "number", "maximum": 10 }, { "type": "null" }] }`. If this member has a limit of its own, the stricter one is written.
- `default` tells the reader what a field that is left out stands for. [The validator](/packages/typescript/validation) does not fill it in: your code does. A text that is no value of the field is not written.
- Other annotations, such as `@meta.example` or `@normalize.trim`, are not in the schema.

## Described values {#described-values}

With [Atscript UI](https://ui.atscript.dev), `@ui.literalLabel` gives a value a label and, as a third argument, a description. Each value with a description becomes a line in the `description` of the field. So whoever reads the schema, such as a language model, knows what the values mean:

```atscript
export interface Paper {
    @meta.description 'What was sent'
    @ui.literalLabel 'invoice', 'Invoice', 'Still to be paid.'
    @ui.literalLabel 'receipt', 'Receipt', 'Already paid, for example in a shop.'
    kind: 'invoice' | 'receipt'
}
```

```json
{
  "type": "string",
  "enum": ["invoice", "receipt"],
  "description": "What was sent\ninvoice: Invoice. Still to be paid.\nreceipt: Receipt. Already paid, for example in a shop."
}
```

- A value that has only a label gets no line.
- The annotation can also stand above the type: `type Kind = 'invoice' | 'receipt'`. If both the type and the field describe a value, the field wins. If the field gives only another label, the description of the type stays.
- With `annotations: false` there are no lines.

## Unknown fields {#unknown-fields}

The option `closed` writes `additionalProperties: false` into every object. An object with [`@expect.unknownProps`](/packages/typescript/validation-rules#unknown-fields) can differ:

| Annotation | without `closed` | with `closed: true` |
|---|---|---|
| none | open | closed |
| `'error'` | closed | closed |
| `'strip'` | open | closed |
| `'ignore'` | open | open |

So with `closed: true`, a client learns only the fields that you declared, also where the validator removes others without an error. A schema for a language model (`strict`) is closed everywhere.

## Where schema and validator differ

A schema accepts the same data as the validator with `unknownProps: 'ignore'`. With the option `closed: true`, it accepts the same as with `unknownProps: 'error'`, the default of the validator. There are four exceptions:

| Case | Validator | Schema |
|---|---|---|
| `@expect.array.uniqueItems` with `@expect.array.key` on fields of the items | compares only the key fields | does not check that items are unique |
| a dynamic key that matches several patterns | one of them must accept the value | all of them must accept it |
| an unknown field in an object with `@expect.unknownProps 'strip'` | removed | refused with `closed: true` |
| a `long` with 19 digits that is too large for 64 bits | refused | accepted |

## Flags of `@expect.pattern` {#flags}

A `pattern` in JSON Schema has no flags, so their effect is written into the pattern itself:

| Flag | In the schema |
|---|---|
| `i` | every letter becomes a group: `abc` is written as `[aA][bB][cC]` |
| `s` | `.` becomes `[\s\S]` |
| `m` | `(?m:…)` around the pattern |
| `y` | `^(?:…)` around the pattern |
| `g`, `u` | no change |

- **`(?i:…)`** is used for the flag `i` where groups of letters are not enough: with a backreference such as `(a)\1`, with `\p{…}`, `\b` or `\B` next to the flag `u`, and with very large character ranges.
- **`(?i:…)` and `(?m:…)` are not understood everywhere.** Node.js reads them from version 23. Some JSON Schema validators refuse them.
- **Add the flag `u` to patterns that are meant for a schema.** Validators such as Ajv read every pattern as if it had this flag. Without it in your model, `\-` or a single `{` is valid for Atscript and an error there.

## Next steps

- [JSON Schema](/packages/typescript/json-schema): make a schema, and its options
- [Schemas for LLM Tools](/packages/typescript/json-schema-llm): which of this a language model accepts
- [Validation Rules](/packages/typescript/validation-rules): what each annotation checks
