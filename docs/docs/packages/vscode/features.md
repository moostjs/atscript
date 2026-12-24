# Features

What the [VS Code extension](./) does in `.as` files. Colors and the folding of generated files work without anything else. The rest needs `@atscript/core` [in the project](./#prepare-the-project).

## Completion

Suggestions appear while you type, or with `Ctrl+Space`:

| Where | What you get |
| --- | --- |
| at the start of a line | `import`, `export`, `annotate`, `interface`, `type` |
| after `@` | the annotations that fit the place, step by step: `@meta`, then `.label` |
| in an argument of an annotation | the values that are allowed, `true` and `false`, types, or fields, as the annotation needs it |
| after `:`, `=`, `\|`, `&` | the types of the file, the imported ones, the primitives, and exported types of other files. For those the `import` is added |
| after a dot | `string.` gives `email` and the others, `User.` gives the fields of `User` |
| after the name of an interface | `extends`, and then the types |
| on an empty line in an interface with `extends` | the inherited fields |
| in an `annotate` block | the fields of the type, also deeper ones: `address.city` |
| in `import { … }` | what the file exports |
| in `from '…'` | files and folders |

The annotations and types of your plugins are included. How to complete the arguments of your own annotations: [Completion and Navigation in Arguments](/plugin-development/editor-support).

## Errors

Errors are the same as those of `asc`: a wrong syntax, unknown types, annotations at the wrong place or with wrong arguments, unknown fields in an `annotate` block, and the messages of plugins. Names that are neither used nor exported are shown faded.

When you change a file, all files that import it are checked again, also through other files. This includes files that change on disk while they are closed, for example after `git checkout`.

## Navigation

| | On | What happens |
| --- | --- | --- |
| **Go to Definition** (`F12`, `Ctrl+click`, on macOS `Cmd+click`) | a type, a field in a path, a field in an argument | opens the place where it is declared, also in another file |
| **Find All References** (`Shift+F12`) | a type or a field | every use in the `.as` files of the project |
| **Rename Symbol** (`F2`) | a type or a field | changes the name everywhere in the `.as` files |

A field is followed to wherever it is named: paths such as `User.address.city`, `annotate` blocks, arguments of annotations, and interfaces that extend its own. A field of the same name in another type stays as it is. When one path names the fields of several types, such as `U.name` with `type U = A | B`, all of them are renamed together.

A rename changes only `.as` files. Your TypeScript code shows errors after you save the model.

## Hover and parameter hints

- Over an annotation: what it means and which arguments it takes.
- Over a type: its description and its annotations, also those from [`annotate` blocks](/packages/typescript/ad-hoc-annotations).
- While you write arguments: their names and types, with the current one marked.

## Types on save {#auto-d-ts-generation}

When you save `order.as`, the extension writes `order.as.d.ts`, so TypeScript knows the change at once. This is the default output of the plugins in your [config](./configuration): without `ts()` in it, nothing is written.

Three things to know:

- **`atscript.d.ts` is not written on save.** This file tells TypeScript the names of all annotations and tags. After a new annotation or primitive, run `npx asc -f dts`.
- **The `.js` files are not written either.** They come from your [bundler](/packages/typescript/build-setup) or from `asc -f js`.
- **A file with errors is written too**, in contrast to `asc`, which leaves the last good files alone.

## Colors and folding

Keywords, types, annotations, their arguments and comments have colors. Fields that are [not data](/packages/typescript/primitives#phantom), such as a button in a form, are grey, once `@atscript/core` is installed.

The Explorer folds `order.as.d.ts` under `order.as`.
