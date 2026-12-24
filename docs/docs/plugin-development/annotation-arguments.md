# Annotation Arguments

What an argument of a [custom annotation](./annotation-system) can be, how it is written in the model, and what your code gets for it at runtime.

## An argument {#fields}

```ts
import { AnnotationSpec } from '@atscript/core'

const width = new AnnotationSpec({
  description: 'Width of the column in a table',
  nodeType: ['prop'],
  argument: { name: 'pixels', type: 'number', description: 'Width in pixels' },
})
```

| Option | Meaning |
| --- | --- |
| `name` | shown in the editor. With a [list of arguments](./annotation-system#the-arguments) it is also the key in the value |
| `type` | one of the [eight types](#types) |
| `optional` | `true`: may be left out, from the end of the list |
| `description` | shown in the editor, Markdown |
| `values` | the only texts allowed, for the type `string`. Another one is an error, and the editor completes them |
| `userText` | the argument is [text that people read](#user-facing-text-usertext) |
| `fieldScope`, `valueScope`, `refFilter` | [completion and navigation](./editor-support) in the editor |

## The types {#types}

| `type` | In the model | At runtime |
| --- | --- | --- |
| `'string'` | `'text'` or `"text"` | the text |
| `'number'` | `42`, `-1.5` | the number |
| `'boolean'` | `true`, `false` | the boolean |
| `'value'` | a text, a number or a boolean, [as the field needs it](#literal-values-value) | the same |
| `'ref'` | the name of a type, `User`, or of a field, `User.id` | [a reference](#ref) |
| `'query'` | a condition in backticks, `` `status = 'open'` `` | [an object](#query) |
| `'expr'` | a calculation in backticks, `` `price * amount` `` | [an object](#expression-and-order-arguments) |
| `'order'` | a sort order in backticks, `` `createdAt desc, id` `` | [a list](#expression-and-order-arguments) |

`atscript.d.ts` has a type for each. Those of the last four are exported by `@atscript/typescript/utils`: `AtscriptRef`, `AtscriptQueryNode`, `AtscriptExprNode` and `AtscriptOrderItem`.

## A value for the field: `value` {#literal-values-value}

Use `'value'` for a default or an example, where the type of the field decides what makes sense:

```atscript
export interface Product {
    @shop.initial 0
    stock: number

    @shop.initial true
    visible: boolean

    @shop.initial 'draft'
    state: string
}
```

The compiler checks the value against the field:

| Type of the field | A number | `true`, `false` | A text |
| --- | --- | --- | --- |
| `string` | error | error | yes |
| `number` | yes | error | not checked |
| `boolean` | error | yes | not checked |
| `decimal`, `long` | yes, but [see below](#exact) | error | must be a valid `decimal` or `long` |
| `unknown` | yes | yes | yes |
| any other, such as an object or a list | error | error | not checked |

- For `A | B` it is enough that one side fits. For `A & B` every side has to.
- A text for a field that is not a `string` is meant to be JSON: `@shop.initial '[1, 2]'` for a list of numbers. Your code parses it, nothing else does.
- The error reads: `@shop.initial at argument #1 ("value"): a number does not fit the field's type (string).`

### `decimal` and `long` {#exact}

These two are [texts at runtime](/packages/typescript/exact-numbers). A number is stored as its text, digit for digit: `12.50` gives `'12.50'`. So it has to be written as that type needs it:

| Field | Refused | Write |
| --- | --- | --- |
| `decimal` | `.5`, `1e3` | `0.5`, `1000` |
| `long` | `1.5`, `01`, a number beyond 2<sup>53</sup> | a whole number. A larger one as a text: `'9223372036854775807'` |

In a union that has a `number`, such as `decimal | number`, a number stays a number.

## A type or a field: `ref` {#ref}

```atscript
export interface Order {
    @shop.lookup User
    customer: string

    @shop.lookup User.id
    seller: string
}
```

| In the model | At runtime |
| --- | --- |
| `User` | a function that returns the type: `() => User` |
| `User.id` | `{ type: () => User, field: 'id' }` |

It is a function because two files may import each other. Call it when you need the type, not while the modules load.

The type has to be declared or imported in the file, else the error is `Unknown identifier "User"`. A primitive such as `string` is an error too. Whether the type has such a field is not checked. [Do it yourself](./annotation-checks#fields-in-arguments) if a wrong name would do harm.

## A condition: `query` {#query}

```atscript
@report.where `status = 'paid' and (total >= 100 or not Order.customer in ('test', 'demo'))`
export interface PaidOrders {
    id: string
}
```

On the left stands a field, on the right a value (text, number, `true`, `false`, `null`) or another field. A field is `status` or `Order.status`. A path into an object needs the type in front: `Order.address.city`.

| In the model | `op` at runtime |
| --- | --- |
| `=`, `!=` | `$eq`, `$ne` |
| `>`, `>=`, `<`, `<=` | `$gt`, `$gte`, `$lt`, `$lte` |
| `in (1, 2)`, `not in (1, 2)` | `$in`, `$nin`, with a list on the right |
| `matches /^A/` | `$regex`, with the pattern as text on the right, `'^A'`. With a flag the slashes stay: `/^A/i` gives `'/^A/i'` |
| `exists`, `not exists` | `$exists`, with `true` or `false` on the right |

A comparison becomes `{ left, op, right }`, and a field in it `{ field: 'status' }` or `{ type: () => Order, field: 'status' }`. `and`, `or` and `not` become `{ $and: […] }`, `{ $or: […] }` and `{ $not: … }`:

```ts
PaidOrders.metadata.get('report.where')
// { $and: [
//   { left: { field: 'status' }, op: '$eq', right: 'paid' },
//   { $or: [
//     { left: { field: 'total' }, op: '$gte', right: 100 },
//     { $not: { left: { type: () => Order, field: 'customer' }, op: '$in', right: ['test', 'demo'] } },
//   ] },
// ] }
```

## A calculation or a sort order: `expr`, `order` {#expression-and-order-arguments}

| `type` | What you can write | Example |
| --- | --- | --- |
| `'expr'` | fields, numbers, `+ - * /`, a minus in front, parentheses, and `coalesce(a, b, …)`, which takes the first value that is not missing | `` `price * 2 + coalesce(fee, 0)` `` |
| `'order'` | fields with commas between them, each with `asc` (the default) or `desc` | `` `createdAt desc, id` `` |

At runtime:

```ts
Report.type.props.get('score')?.metadata.get('report.score')
// { op: '+', args: [
//   { op: '*', args: [{ field: 'price' }, 2] },
//   { op: 'coalesce', args: [{ field: 'fee' }, 0] },
// ] }

Report.metadata.get('report.sort')
// [{ ref: { field: 'createdAt' }, desc: true }, { ref: { field: 'id' } }]
```

- A minus in front of a field is `{ op: 'neg', args: [field] }`.
- `a -5` means `a - 5`.
- A number must be between -(2<sup>53</sup> - 1) and 2<sup>53</sup> - 1.
- `/` divides. A regular expression is possible only after `matches` in a condition.

Atscript stores what stands in the backticks and reports what it cannot read. It does not calculate or filter, and it does not check that the fields exist.

## Text that people read {#user-facing-text-usertext}

Set `userText: true` on a `string` argument that holds a label, a hint or a message. [Translation](/packages/typescript/i18n) finds the texts of your annotation through it:

```ts
// plugins/texts.ts
import { AnnotationSpec } from '@atscript/core'

export const annotations = {
  shop: {
    hint: new AnnotationSpec({
      description: 'A hint below the field',
      argument: { name: 'text', type: 'string', userText: true },
    }),
    action: new AnnotationSpec({
      description: 'A button',
      argument: [
        { name: 'id', type: 'string' }, // for the program, not a text to read
        { name: 'label', type: 'string', userText: true },
      ],
    }),
    title: new AnnotationSpec({
      description: 'A title that the client computes',
      argument: { name: 'fn', type: 'string', userText: 'expression' },
    }),
  },
}
```

`'expression'` is for an argument that holds the source of a function, which the client runs: `@shop.title '(v) => v.name ? "Edit" : "New"'`. The texts are the ones in quotes inside the source. See [Texts computed on the client](/packages/typescript/i18n#expressions-texts-computed-on-the-client).

Two functions tell which annotations hold texts:

| Function | Use it |
| --- | --- |
| `userTextAnnotations(tree)` of `@atscript/core` | in a tool that has the config: it returns a map of all flagged annotations in an `annotations` tree |
| `userTextOf(name)` of `@atscript/typescript/utils` | at runtime, for one annotation. `userTextKeys()` returns a map of all that are known |

Both answer in the same way:

| Annotation above | Answer | Where the text is |
| --- | --- | --- |
| `shop.hint` | `true` | the value itself. With `multiple: true`, each value |
| `shop.action` | `['label']` | these keys of the value |
| `shop.title` | `'expression'` | in the source, which is the value |

In a list of arguments an expression has `()` after its name: `['fn()']`. For an annotation without texts the answer is `undefined`.

At runtime, the annotations of Atscript itself are always known, and one of a plugin as soon as a generated module that uses it is loaded. If your code sets it with `metadata.set()`, call `registerUserText('shop.hint')` first; the second parameter is the answer from the table, `true` by default.

## Next steps

- [Completion and Navigation in Arguments](./editor-support)
- [Check Where an Annotation Is Used](./annotation-checks)
