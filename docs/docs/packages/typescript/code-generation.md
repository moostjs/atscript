# Code Generation

The TypeScript plugin generates code from `.as` files in two formats: `.d.ts` for type checking and `.js` for runtime metadata.

## DTS Format

The default format. Generates TypeScript declaration files for static type checking and IDE support.

Given this `.as` file:

```atscript
@meta.description 'A product in the catalog'
export interface Product {
    @meta.label 'Product Name'
    @expect.minLength 3
    name: string

    @expect.min 0
    price: number

    inStock: boolean
}
```

The generated `.d.ts`:

```typescript
export declare class Product {
  name: string
  price: number
  inStock: boolean
  static __is_atscript_annotated_type: true
  static type: TAtscriptTypeObject<keyof Product & string, Product>
  static metadata: TMetadataMap<AtscriptMetadata>
  static validator: (opts?: Partial<TValidatorOptions>) => Validator<typeof Product>
  static toJsonSchema: () => any
  static toExampleData?: () => any
}
export declare namespace Product {
  type DataType = Product
}
```

Key points:

- Interfaces become `declare class` with instance properties and static members
- The static members provide access to type metadata, validation, JSON Schema, and example data at runtime
- `toExampleData` is always optional — when `exampleData: true` is set in plugin options, it's rendered without deprecation; otherwise it's marked `@deprecated`
- `Product.DataType` is a type alias for the data shape — useful for generic utilities
- A `decimal` field is written `decimal` and a `long` field `long`: global types that `@atscript/typescript/utils` declares, `string` with a type-only marker that typed queries recognise as an exact number (see [`decimal` and `long` in TypeScript](/packages/typescript/primitives#decimal-and-long-in-typescript))
- A file that re-exports an imported type (`export annotate User { … }`, see [Export Rules](/packages/typescript/ad-hoc-annotations#export-rules)) gets `export { User }`, and every declaration of its `.d.ts` is written `export`, exported or not: a `.d.ts` with an `export { … }` statement exports only what it marks. The file exports the same names as without the re-export

### DB entity statics

Interfaces annotated with `@db.table`, `@db.view` or `@db.view.for` additionally get `static __flat` and `static __ownProps` — maps from every dot-notation path (`"address.zip"`) to its value type, which the [DB layer](https://db.atscript.dev) uses to type filters, `$select` and `$sort`. Intermediate paths are `never` and `@db.json` fields are `string`; optional entries are typed `<type> | null` (`"address.zip"?: string | null`) because the DB layer treats optional as nullable in filters — the instance properties keep their plain `zip?: string` shape. A recursive type is listed down to where it repeats: a property leading back to a type already expanded on its path is listed as `never`, and nothing below it (`Category.parent` in `interface Category { parent?: Category }`). A table whose flattening reaches [mutually recursive merges](/packages/typescript/interfaces-types#merges-the-compiler-rejects) is a compile error.

A navigation property is listed in `__flat` (`"author"?: never`) and nothing below it: the related table's paths are in that table's own `__flat`, so `author.name` is not a filter, `$select` or `$sort` path of this table. `__ownProps` leaves out navigation properties, and `static __navProps` maps each navigation property to its target table's class, so the DB layer types a relation filter (`$some` / `$none`) and the `$with` controls by that table's own `__ownProps` / `__navProps`:

```typescript
static __navProps: {
  "author"?: typeof Author
  "comments": (typeof Comment)[]
}
```

An entry is the class, not a row type: to read it as a row type, take `InstanceType` of the class — of the array's element for a to-many relation (`InstanceType<NavPropsOf<typeof Post>['comments'][number]>`). A navigation property a view inherits from a table declared in another file is written `typeof import("./tables.as").OrderLine` when that table is not in scope in the view's file (see [Interface Extends](#interface-extends)).

A navigation property is a field annotated `@db.rel.to`, `@db.rel.from`, `@db.rel.via` or `@db.rel.store` (a relation resolved by the store: an adapter that reads the related rows itself, without foreign keys). The list is `NAV_PROP_ANNOTATIONS`, exported by `@atscript/core` and, without loading the compiler (run-time or browser code), by `@atscript/core/nav`.

Four more statics name fields by their annotations, each written only when a field has one:

| Static      | Fields                                           | Type                                            |
| ----------- | ------------------------------------------------ | ----------------------------------------------- |
| `__pk`      | `@meta.id` (and single-field `@db.index.unique`) | the key's type, an object of several key fields |
| `__version` | `@db.column.version`                             | the property name                               |
| `__dim`     | `@db.column.dimension`                           | the property names                              |
| `__measure` | `@db.column.measure`                             | the property names                              |

They follow the annotations each field has at runtime: inherited fields count, and so do `annotate` blocks, in any file of the build. Like `__flat`, they exist only in the `.d.ts`.

A [writable view](https://db.atscript.dev/views/writable-views) (`@db.view.writable`) also gets `static __write: typeof <Table>`, its `@db.view.for` table, the one a write through the view goes to: the [DB layer](https://db.atscript.dev) types such writes by the table, so a field the view declares itself (a join column, a computed field) is not part of a write. Like `__flat`, it exists only in the `.d.ts`.

### Interface Extends

When an interface uses `extends`, the first parent becomes the TypeScript `extends` target; properties from additional parents and own properties are merged into the class body. At runtime an inherited prop is the parent's own prop node, and a prop several parents declare reads through all of theirs (see [Interface Extends](/packages/typescript/interfaces-types#interface-extends)), so `metadata.get(...)` works on every inherited prop.

An inherited prop can name a type its own file has in scope and the inheriting file does not: not imported there, imported but unused, or another declaration of that name. The `.d.ts` then reaches it through its file — `note: import("./tables.as").Status`, `"tags": import("./tables.as").Tags` in `__flat`, `TAtscriptField<import("./tables.as").Meta, "labels">` for a type path — and a package's `.as` by the specifier it is imported by (`import("@acme/models/tables.as").Status`).

For types (not interfaces), a companion `namespace` carries the same `__is_atscript_annotated_type`, `type`, `metadata`, `validator`, `toJsonSchema`, and `toExampleData` static members.

### Type paths

A [type path](/packages/typescript/interfaces-types#reference-a-field-type-paths) to a scalar field is written as that scalar (`customerId: string /* id */`). Any other path is a chain of `TAtscriptField` steps, a type-only export of `@atscript/typescript/utils`:

```typescript
// office?: Account.job.office   (type Account = User | null; office: Address)
office?: TAtscriptField<TAtscriptField<Account, "job">, "office">
```

`TAtscriptField<T, K>` is `T[K]` for each object branch of `T` that declares `K`, and nothing for the other branches (`null`, scalars, arrays, objects without `K`; a key that only pattern properties match is not a declared property). So a path through a union is the union of its fields, and a step through an optional property (`work?: Job`) does not index `undefined`.

The data type and the runtime descriptor of a type alias of a path can differ. Fields of one type are one TypeScript type (`extends` and merges work on it), but the runtime keeps one item per field, so the descriptor (`Z.type`) is typed as the union the runtime holds:

```typescript
// type Z = Place.address   (type Place = Office | Home, both `address: Address`)
export type Z = TAtscriptField<Place, 'address'> // Address
declare namespace Z {
  const type: TAtscriptTypeComplex<Z> // a union: one item per field
}
```

A path naming several `phantom` fields is one phantom node at runtime, and its descriptor is typed as that node (`TAtscriptTypeFinal`).

## JS Format

Generates JavaScript files with full runtime metadata. Use this when you need validation, metadata access, or serialization.

The generated `.js` registers the type tree at module load via internal builder calls — you should not need to read or hand-write it. The `.d.ts` is the consumer-facing surface; the `.js` exists to make the static members on each generated class actually work at runtime. Set [`jsonSchema`](/packages/typescript/configuration#jsonschema) and [`exampleData`](/packages/typescript/configuration#exampledata) in plugin options to control what runtime helpers get pulled in, and [`compileValidators`](/packages/typescript/configuration#compilevalidators) to add build-time validator checks.

## When to Use Which

|                        | `.d.ts`           | `.js`                        |
| ---------------------- | ----------------- | ---------------------------- |
| **Type checking**      | Yes               | Yes (with `.d.ts` alongside) |
| **IDE IntelliSense**   | Yes               | Yes                          |
| **Runtime validation** | Needs `.js`       | Yes                          |
| **Metadata access**    | Needs `.js`       | Yes                          |
| **JSON Schema**        | Needs `.js`       | Yes                          |
| **Bundle size**        | Zero (types only) | Includes runtime metadata    |

In practice, use `.d.ts` during development (generated by VSCode extension on save) and `.js` for builds that need runtime features.

## Next Steps

- [CLI](/packages/typescript/cli) — build `.as` files from the command line
- [Type Definitions](/packages/typescript/type-definitions) — understand the generated type structure
- [Validation](/packages/typescript/validation) — validate data against generated types
