# Annotations Reference

All built-in annotations, their arguments, and where they may stand. For how to use them, start with [Annotations](/packages/typescript/annotations).

In the tables, an argument in square brackets is optional. The names of the arguments are the keys that your code gets: `metadata.get('expect.min')` gives `{ minValue: 1, message: '…' }`. See [What `get()` returns](/packages/typescript/metadata-export#what-get-returns).

| Place | Meaning |
|---|---|
| field | above a field, or in an `annotate` block |
| type | above a `type` |
| interface | above an `interface` |

## Meta annotations (`@meta.*`) {#meta-annotations-meta}

| Annotation | Arguments | Where | Meaning |
|---|---|---|---|
| `@meta.label` | `text` | everywhere | the name for people |
| `@meta.description` | `text` | everywhere | a longer explanation |
| `@meta.documentation` | `text` | everywhere | one line of a longer text in Markdown. May be repeated |
| `@meta.id` | | field | the field identifies the object. Several fields together form one key |
| `@meta.sensitive` | | field, type | the value must not appear in logs or on the screen |
| `@meta.readonly` | | field, type | the value is not to be edited |
| `@meta.required` | `[message]` | string or boolean | [must be filled in](#form-validation-meta-required) |
| `@meta.default` | `value` | field, type | the value at the start. [How it is read](/packages/typescript/create-data#write-defaults-and-examples) |
| `@meta.example` | `value` | field, type | an example, read in the same way |

- The validator checks only `@meta.required`. All others are facts for your code and for tools: for example, nothing hides a field with `@meta.sensitive` by itself.
- `@meta.id`, `@meta.required`, `@meta.default` and `@meta.readonly` are [not passed on](/packages/typescript/annotations#not-passed-on) to fields that use the type.

## Validation annotations (`@expect.*`) {#validation-annotations-expect}

[Validation Rules](/packages/typescript/validation-rules) says exactly what each rule accepts, and names the error codes.

| Annotation | Arguments | For | The value must |
|---|---|---|---|
| `@expect.minLength` | `length, [message]` | string, list | have at least this length |
| `@expect.maxLength` | `length, [message]` | string, list | have at most this length |
| `@expect.pattern` | `pattern, [flags], [message]` | string | match the regular expression. May be repeated: all must match |
| `@expect.min` | `minValue, [message]` | number | be this number or more |
| `@expect.max` | `maxValue, [message]` | number | be this number or less |
| `@expect.exclusiveMin` | `exclusiveMinValue, [message]` | number | be more than this number |
| `@expect.exclusiveMax` | `exclusiveMaxValue, [message]` | number | be less than this number |
| `@expect.int` | `[message]` | number | be a whole number |
| `@expect.minKeys` | `count, [message]` | object | have at least this many keys |
| `@expect.maxKeys` | `count, [message]` | object | have at most this many keys |
| `@expect.unknownProps` | `'error'`, `'ignore'` or `'strip'` | object | no rule: what happens to [fields that the object does not have](/packages/typescript/validation-rules#unknown-fields) |
| `@expect.array.uniqueItems` | `[message]` | a field with a list | not contain an item twice |
| `@expect.array.key` | `[message]` | a field of the items | no rule: the field [identifies the item](/packages/typescript/validation-rules#unique-items) |
| `@expect.message` | `message` | field, type | no rule: [your text for a wrong type](/packages/typescript/validation-errors#write-your-own-message) |

- **They also fit a field that may be `null`**, such as `number | null`. `null` passes. On a union of different types, such as `number | string`, they are an error. Only `@expect.unknownProps` does not fit a field that may be `null`: write it above the type of the object.
- **They do not fit `decimal` and `long`**, which are strings.
- **Each is about one field.** Where to write a rule that compares two: [Rules about several fields](/packages/typescript/validation-rules#rules-about-several-fields).
- **`@expect.array.key`** needs a field of type `string`, `number` or `long` that is not optional. With several such fields, all of them together identify the item.
- **`flags` of a pattern**: `i`, `m`, `s`, `u` and `y`, in this order. `g` is allowed but has no effect. For a message without flags, write `''`.

### Required fields (`@meta.required`) {#form-validation-meta-required}

A plain `string` accepts an empty text. With `@meta.required` it needs at least one character that is not white space, and a `boolean` must be `true`. `string.required` and `boolean.required` are the same, without a text of your own. What happens with missing values and `null` is in [Required values](/packages/typescript/validation-rules#required-values).

## Normalize annotations (`@normalize.*`) {#normalize-annotations-normalize}

| Annotation | What it does with a text |
|---|---|
| `@normalize.trim` | removes white space at the start and the end |
| `@normalize.lowercase` | makes all letters small |
| `@normalize.uppercase` | makes all letters capital |

- **The validator does not do this.** It happens when you call [`normalizeForType()`](/packages/typescript/clean-input#what-normalizefortype-changes) before the check. The [Moost validation pipe](/packages/moost-validator/#normalized-input) does it for you.
- They have no arguments, and stand above a field or a `type` with a text: `string`, `string | null`, or a union of fixed texts such as `'free' | 'pro'`. A list needs them on the type of its items.
- If a field has several, they run in the order of this table. Lowercase together with uppercase makes no sense, and the compiler warns.

## Annotations for the compiler (`@emit.*`) {#emit-annotations-emit}

They stand above an `interface`, a `type` or an `annotate` block.

| Annotation | What it does |
|---|---|
| `@emit.jsonSchema` | makes the [JSON Schema](/packages/typescript/json-schema#one-type) of this type during the build, also if the option `jsonSchema` is off |
| `@emit.compiledValidator` | [compiles the validator](/packages/typescript/compiled-validators#per-type-opt-in-emit-compiledvalidator) of this type, also if the option `compileValidators` is off |

## In `annotate` blocks (`@annotate.*`) {#annotate-block-directives-annotate}

| Annotation | Arguments | What it does |
|---|---|---|
| `@annotate.reset` | `annotation` | [removes an annotation](/packages/typescript/remove-annotations). May be repeated |

## From other packages

| Annotations | Where they are explained |
|---|---|
| `@db.*` | Atscript DB: [Annotation Reference](https://db.atscript.dev/adapters/annotations) |
| `@ui.*` | Atscript UI: annotations for [forms](https://ui.atscript.dev/forms/annotations) and for [tables](https://ui.atscript.dev/tables/annotations) |
| `@wf.*` | Atscript UI: [annotations for workflows](https://ui.atscript.dev/api/moost-wf#annotations) |
| `@arbac.*` | Aooth: [roles and attributes of a user](https://aooth.moost.org/moost/atscript) |
| your own | [Custom Annotations](/packages/typescript/custom-annotations) |

An annotation that nobody defined is an error: `Unknown annotation "@meta.lable"`. The option [`unknownAnnotation`](/packages/typescript/custom-annotations#unknown) changes this.

## How arguments are written {#annotation-syntax}

| Kind | Example | Notes |
|---|---|---|
| text | `'Email'`, `"Email"` | taken as written. `\n` stays two characters |
| number | `18`, `-5`, `0.5` | |
| boolean | `true`, `false` | |
| a type or a field | `Customer.id` | without quotes. For annotations that [ask for one](/plugin-development/annotation-arguments#ref) |
| condition, calculation or order | `` `status != 'done'` `` | in backticks. For annotations that [ask for one](/plugin-development/annotation-arguments#query) |

- One annotation per line. Commas separate its arguments.
- A quote inside a text of the same kind needs a backslash, and **the backslash stays in the text**: `"say \"hi\""` gives `say \"hi\"`. So take the other kind of quote outside.
- A text can end with a backslash only if you write two: `"C:\\"`. Both stay.
- Comments with `//` or `/* … */` may stand at the end of the line, between two arguments, or on lines of their own. A comment over several lines ends the annotation.
