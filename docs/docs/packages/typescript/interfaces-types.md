# Interfaces and Types

You write models almost as you write types in TypeScript: with `interface`, `type`, `?`, `[]`, `|` and `&`. This page shows what you can write, and what is different.

```atscript
// src/customer.as
export type Plan = 'free' | 'pro'

export interface Address {
    street: string
    city: string
}

export interface Customer {
    name: string
    plan: Plan
    address: Address
    contact: {
        email: string.email
        phone?: string.phone
    }
    tags: string[]
}
```

A property ends with a new line, a comma or a semicolon. Comments are `//` and `/* */`; they do not get into the generated files. The types with a dot, such as `string.email`, are on the page [Primitives](/packages/typescript/primitives).

## Optional fields and `null`

| Field | May be missing | May be `null` |
|---|---|---|
| `note: string` | no | no |
| `note?: string` | yes | **yes** |
| `note: string \| null` | no | yes |

::: warning An optional field may also be `null`
The validator accepts `null` for `note?: string`, but the TypeScript type is still `note?: string`. In your code, test with `order.note == null` and not with `=== undefined`.
:::

## Lists and tuples

```atscript
export interface Track {
    tags: string[]
    grid: number[][]
    position: [number, number]
    sizes: ('s' | 'm' | 'l')[]
}
```

A tuple such as `[number, number]` has exactly this length. As in TypeScript, `[]` belongs only to the type right before it: `'a' | 'b'[]` is the text `a`, or a list of `b`. Write `('a' | 'b')[]` for a list of both.

## One of several

A `|` between types means that the value has one of them:

```atscript
export type Status =
    | 'open'
    | 'shipped'
    | 'returned'

export interface Card {
    kind: 'card'
    last4: string
}

export interface Invoice {
    kind: 'invoice'
    dueInDays: number.int
}

export type Payment = Card | Invoice
```

Give each object a field with a fixed value of its own, here `kind`. TypeScript can then tell the objects apart. So can the validator: for data with `kind: 'card'` it reports only what is wrong with the card.

## Names for values

A `type` gives a name to any type. The rules above it hold wherever you use the name:

```atscript
@expect.minLength 3
@expect.maxLength 20
export type Username = string

export interface Account {
    username: Username
}
```

A `type` has a validator too: `Username.validator()`. A few annotations are not passed on from the type to the field, see [Annotations](/packages/typescript/annotations#not-passed-on).

A `type` without annotations is just another name. After `type Client = Customer`, `Client` and `Customer` are the same type, also at runtime.

## Free keys

By default, an object may have only the keys that the model names. The validator reports every other key as `Unexpected property`. For keys that you do not know in advance, put a pattern in square brackets:

```atscript
export interface Settings {
    mode: 'development' | 'production'
    [/^PUBLIC_/]: string
}

export interface Translations {
    [*]: string
}
```

- `[/^PUBLIC_/]` allows all keys that match this regular expression.
- `[*]` allows any key. It is the replacement for `Record<string, string>`.

In TypeScript, both become `[key: string]`. TypeScript wants this type to fit all fields of the object, so it is a union of the types of all fields.

To allow unknown keys for a single check instead, see [Allow or remove extra fields](/packages/typescript/validation#allow-or-remove-extra-fields).

## Types that contain themselves

```atscript
export interface Category {
    name: string
    parent?: Category
    children: Category[]
}

export type Json = string | number | Json[]
```

There must be an object, a list or a tuple in between. `type A = string | A` is an error: `Circular type "A"`.

## What TypeScript has and Atscript has not

A model describes data that can be sent as JSON. What does not fit is an error, mostly `Unexpected token` or `Unknown identifier`.

| In TypeScript | In Atscript |
|---|---|
| `Array<T>` | `T[]` |
| `Record<string, T>`, `[key: string]: T` | [`{ [*]: T }`](#free-keys) |
| `Date` | `string.isoDate` or `number.timestamp` ([Dates and times](/packages/typescript/primitives#dates-and-times)) |
| `bigint` | [`long`](/packages/typescript/exact-numbers) |
| `enum` | a union of fixed values: `'open' \| 'shipped'` |
| `true` or `false` as a type | `boolean`; `boolean.required` if it must be `true` |
| `any`, `object` | [`unknown`](/packages/typescript/primitives#unknown), or an interface |
| `Customer['email']` | [`Customer.email`](/packages/typescript/type-paths) |
| `Partial<T>` | the validator option [`partial`](/packages/typescript/validation#check-a-partial-update) |
| `Pick`, `Omit` | small interfaces, [put together](/packages/typescript/combine-types) into bigger ones |
| `extends` with a stricter type for an inherited field | [`&` instead of `extends`](/packages/typescript/combine-types#combine-types-with) |
| `[A, ...B[]]`, `[A, B?]`, `[x: A]` | `[A, B]`, or a list |
| `readonly`, methods, functions, classes | leave them out; write code in a `.ts` file |
| generics, `keyof`, `typeof`, conditional and template literal types | write the type out |

The generated types are ordinary TypeScript types. So a type such as `Omit<Customer, 'tags'>` works in your `.ts` files, but it has no validator.

## Names you cannot use

- **For a type**: the reserved words of the language, such as `delete`, `class` or `type`, and the names of primitives, such as `long`. A field may have such a name.
- **For a field**: names that every JavaScript object has already, such as `constructor`, `toString` or `valueOf`.

A field name with other characters goes in quotes: `'content-type': string`.

## Next steps

- [Primitives](/packages/typescript/primitives): email addresses, whole numbers, dates
- [Annotations](/packages/typescript/annotations): rules and labels
- [Extend and Combine Types](/packages/typescript/combine-types): build bigger types from smaller ones
