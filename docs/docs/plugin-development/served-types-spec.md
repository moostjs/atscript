# Served Types Specification

This page defines the JSON of an Atscript type that a server sends to a client. It is for somebody who writes a server or a client in another language. A `.as` model gives the same model and the same metadata everywhere, so whoever writes this JSON and whoever reads it MUST follow this page.

The reference is `serializeAnnotatedType()` and `deserializeAnnotatedType()` of `@atscript/typescript/utils`. If you use TypeScript, read [Send Types to a Client](/packages/typescript/serialization) instead.

A server that offers database tables, called a database host here, sends such a type inside its `/meta` response. The rest of that response is specified in [the `/meta` contract](https://db.atscript.dev/http/meta-contract) on db.atscript.dev.

## The document {#serialized-type}

A document is one [node](#nodes), the root, plus a version:

```json
{
  "$v": 2,
  "type": {
    "kind": "object",
    "props": {
      "title": {
        "type": { "kind": "", "designType": "string", "tags": ["string"] },
        "metadata": { "meta.label": "Title", "expect.maxLength": { "length": 200 } }
      },
      "version": {
        "type": { "kind": "", "designType": "number", "tags": ["int", "number"] },
        "metadata": { "expect.int": {} }
      },
      "note": {
        "type": { "kind": "", "designType": "string", "tags": ["string"] },
        "metadata": {},
        "optional": true
      }
    },
    "propsPatterns": [],
    "tags": []
  },
  "metadata": { "meta.label": "Ticket" },
  "id": "Ticket"
}
```

| Key of the root | Rule |
| --- | --- |
| `$v` | MUST be `2`. A reader MUST refuse any other value. The reference throws, so that the caller serializes the type again |
| `$i18n` | Optional: texts that a server adds in the language of the client, message templates by their code and translated texts by their source text. A reader that does not translate ignores it. See [Translate Texts](/packages/typescript/i18n#serving-a-translated-type) |

A reader MUST ignore a key that it does not know, in the root and in every node. A key can then be added without breaking the clients that are already there.

**The order of keys.** A writer writes `props` in the order of the declaration. In JSON made by JavaScript, names that are integers come first: `{ a, '1' }` is written as `1`, `a`. A store may also sort the keys of an object, as `jsonb` of PostgreSQL does. So a reader MUST NOT rely on the order of keys to resolve a [`$ref`](#named-types), and may use it only for the order of fields on a screen.

## Nodes {#nodes}

The root, every property, array element, member of a union and full body of a reference is a node:

| Key | Type | Meaning |
| --- | --- | --- |
| `type` | [type definition](#type-definitions) | The structure |
| `metadata` | object | Name of the annotation → [value](#metadata) |
| `optional` | `true` | The field may be missing. When it may not, the key is left out; `false` is never written |
| `id` | string | The [id of a named type](#named-types) in this document |
| `origId` | string | The name of the type, when `id` differs from it: `Helper` for `Helper@1` |
| `anon` | `true` | The type has no name. Its `id` is there only so that a `$ref` can point to it, and a reader restores the node without an id |
| `cut` | integer | Nodes with the same number stand for the same type, for readers that stop where a type repeats (to list its paths or to make default values). It stands on nodes without a name, also together with `anon`. A reader that does not walk recursive types ignores it |
| `ref` | `{ field, type }` | The [type that the field refers to](#references). Only there when the writer was asked for references |

## Type definitions {#type-definitions}

`type.kind` tells the shape:

| `kind` | Keys | Meaning |
| --- | --- | --- |
| `""` | `designType`, `value?`, `tags` | A primitive, or a literal when `value` is there |
| `"object"` | `props`, `propsPatterns`, `tags` | `props`: name → node. `propsPatterns`: `[{ "pattern": { "source", "flags" }, "def": node }]`: `def` is the type of every key that matches |
| `"array"` | `of`, `tags` | `of`: the node of the elements |
| `"union"`, `"intersection"`, `"tuple"` | `items`, `tags` | `items`: the nodes of the members, in order |
| `"$ref"` | `id`, `own?` | One more use of a [named type](#named-types) |

- **`designType`** is one of `string`, `number`, `boolean`, `decimal`, `long`, `null`, `undefined`, `object`, `any`, `never` and `phantom`. A reader that meets another one cannot check that node. The reference throws `Unknown type "<designType>"`. So do not serve types to clients that are older than the server.
- **`value`** is a string, a number or a boolean. It is never written for `phantom`.
- **`tags`** stands on every shape but `$ref`: the tags of the type, `["email", "string"]` for `string.email`. Their order means nothing.
- **Regular expressions** (`source` and `flags` here, `pattern` and `flags` in an `@expect.pattern` value) are in ECMAScript syntax. A host with another engine translates them. How they are applied is in the [validation specification](/plugin-development/validation-spec#javascript-rules).
- **Intersections** of object types arrive as one merged object, see [Intersections](/plugin-development/validation-spec#intersections).

## Metadata values {#metadata}

`metadata` holds every annotation that is in effect at the node, once: its own and those it takes from the type it refers to. An annotation that is declared with `passedWhenReferred: false` is not taken over. See [Runtime Metadata](/plugin-development/runtime-metadata).

The shape of a value follows from the [declaration of the annotation](/plugin-development/annotation-system). A generator for another language MUST produce the same shapes:

| Declaration | Value | Example |
| --- | --- | --- |
| No argument | `true` | `@meta.id` → `true` |
| One argument (`argument` is an object) | The argument. `true` when it is optional and left out | `@meta.label 'Title'` → `"Title"` |
| Several arguments (`argument` is a list) | An object with the name of each argument that was given. One that was left out is not there; it is never `null` | `@expect.maxLength 200` → `{ "length": 200 }`, `@expect.int` → `{}` |
| `multiple: true` | A list of the values above, one per line. With `mergeStrategy: 'append'` the inherited ones come first | two `@expect.pattern` lines → `[{ "pattern": "…" }, { "pattern": "…" }]` |
| Not declared by any plugin | `true` without arguments, the value for one argument. For several arguments a list with only the first one. A list when the annotation is repeated | `@x.y 'a'` → `"a"`, `@x.y 'a', 2` → `["a"]` |

- An argument is a string, a number, a boolean or `null`. Arguments that are [expressions or orders](/plugin-development/annotation-arguments) are objects.
- Plain objects and lists are written as they are. When one contains itself, the repeat is written as the text `"[Circular]"`.
- A **type** as an argument (`@ui.valueHelp Country`, or the `{ type, field }` of a field in an expression) is written as `{ "id": "Country" }`. When the writer was asked for [references](#references), the annotations on the type are added: `{ "id": "Country", "metadata": { … } }`. Inside that `metadata` a type is always `{ "id" }`, so the output ends. A field of a type is `{ "type": { "id": …, "metadata": … }, "field": "value" }`. A type without a name has the id `""`.
- A function cannot be written as JSON and is lost. For annotations that hold JavaScript as text see [below](#js-only-metadata).

## Named types and `$ref` {#named-types}

A node with an `id` is a named type. It is written in full once. Every other use is a `$ref`, so shared types stay small and a type that contains itself can be written at all:

```json
{
  "status": {
    "type": { "kind": "", "designType": "string", "tags": ["string"] },
    "metadata": { "meta.description": "Ticket status" },
    "id": "Status"
  },
  "previous": {
    "type": { "kind": "$ref", "id": "Status", "own": true },
    "metadata": { "meta.label": "Previous status", "meta.description": "Ticket status" },
    "optional": true,
    "id": "Status"
  },
  "again": {
    "type": { "kind": "$ref", "id": "Status" },
    "metadata": {},
    "id": "Status"
  }
}
```

**For a writer:**

- There MUST be exactly one full node per `id` in a document. Every other node with that `id` is a `$ref`.
- **Without `own`** the use adds nothing to the full node: `metadata` is `{}` and there is no `ref`.
- **`own: true`** MUST be set when the use differs from the full node: other metadata (annotations on the field), another `optional`, another target of `ref`, or another name. Then `metadata`, `optional` and `ref` are those of the use, complete. Compare values by their content, and a type inside a value by the type it leads to.
- **Two types with one name** MUST get different ids: two files that each declare `Helper` give `Helper`, `Helper@1`, `Helper@2`, … Those with a number have `origId: "Helper"`. The `$ref` nodes use the id of the document.
- **An alias with annotations of its own** (`@meta.label 'Item'` above `type Item = Line`) is a type of its own over the same structure. When that structure is already written as `Line`, the alias is a `$ref` with `own: true`, `"id": "Line"` and `"origId": "Item"`. An alias without annotations is its target.
- **A type without a name** that is used in several places, or that contains itself (`interface T { d?: { x?: T.d } }`), gets the id `Recursive`, `Recursive@1`, … and `anon: true`. A primitive without a name is never written as a `$ref`, always in full.

**For a reader:**

- A `$ref` can stand before its full node, or inside it. Index the full nodes first, or look the node up when you meet its `$ref`.
- Without `own`, the use is the same node as the full one.
- With `own`, make a node of its own with the `metadata`, `optional` and `ref` of the use and the structure of the full node.
- The name of the type is `origId`, else `id`. With `anon` it has none.
- When the full node is missing, because a host removed it, the reference reads the `$ref` as an object type without properties.

## References (`ref`) {#references}

A field can refer to another named type: a relation (`owner: User`), the type of a field (`ownerId: User.id`), the elements of an array (`Line[]`, then `ref` stands on `type.of`). `ref.field` is the path inside the target (`"id"`, `"address.city"`), or `""` for the whole type.

`refDepth` of the writer says how much of the target is written:

| `refDepth` | `ref` in the document |
| --- | --- |
| `0` (default) | none |
| a whole number `N` | `ref.type` is a full node, and references inside it are followed `N` levels deep. `$ref` works across the whole document |
| `N.5` (`0.5`, `1.5`) | the same, and at the last level `ref.type` is a **shallow target** `{ "id", "metadata" }`: the name and the annotations on the type, without its structure |

A reader that meets a shallow target does not know its structure. The reference reads it as an object type without properties. A client of a database host gets the structure from the `/meta` of the target, whose address is in `metadata["db.http.path"]`; see [the `/meta` contract](https://db.atscript.dev/http/meta-contract#http-path).

## Metadata that holds JavaScript {#js-only-metadata}

Some annotations hold JavaScript as text. It is valid JSON and is sent unchanged, but it needs a JavaScript engine. A host or a client without one MUST ignore it. The server decides in any case.

| Where | What it is | Without JavaScript |
| --- | --- | --- |
| `ui.form.validate` | A rule of a form, `(value, data, context, entry, t) => boolean \| string` | Skip it: the server validates |
| `ui.form.fn.*`: `title`, `submit.text`, `submit.disabled`, `label`, `description`, `hint`, `placeholder`, `disabled`, `hidden`, `readonly`, `value`, `classes`, `styles`, `options`, `attr` | Computed properties of a form | Skip them: the fixed annotations still apply |
| `ui.table.fn.*`: `attr`, `classes`, `styles` | Computed properties of a table cell | Skip them |
| `actions[].disabled` in a `/meta` response | Which rows an action is not for, `(rows) => (boolean \| string)[]` | Use the `$actions` and `$disabledReasons` of each row |
| `rule` of a password policy that `@aooth/user` sends to a login form | `(v) => …` | Skip it: the server checks every policy |

The `ui.*` annotations belong to [Atscript UI](https://ui.atscript.dev/forms/dynamic-fields), the last row to [Aooth](https://aooth.moost.org/user/policy#transferable-policies).

## Next steps

- [The `/meta` contract](https://db.atscript.dev/http/meta-contract): which annotations a database host serves, and what stands around the type
- [Validation specification](/plugin-development/validation-spec): how data is checked against a type
- [Send Types to a Client](/packages/typescript/serialization): the same from the point of view of a TypeScript app
