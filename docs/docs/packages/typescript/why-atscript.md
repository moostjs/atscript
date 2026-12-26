# Why Atscript

Think of one field, the email address of a customer. It is a `string` in a TypeScript type. It is a rule in the code that checks requests, a column in a database, an input with a label in a form, and a line in the API documentation. Each of them is written in another place, and when the field changes, you have to find them all.

With Atscript you write the field once:

```atscript
export interface Customer {
    @meta.label 'Email'
    @expect.maxLength 100
    email: string.email
}
```

The type, the check and the label come from these lines. If you use [Atscript DB](https://db.atscript.dev/guide/what) and [Atscript UI](https://ui.atscript.dev/guide/what), the column and the input do too.

## What is different

Libraries such as Zod solve a part of this problem: you write a schema in TypeScript, [take the type from it](https://zod.dev/basics#inferring-types), [add a label](https://zod.dev/metadata) and [make a JSON Schema](https://zod.dev/json-schema). Atscript differs in these points:

- **The model is not code.** A tool reads an `.as` file without running your app. So the same file can give a TypeScript type, a Java record and a database table.
- **A model has room for every kind of fact.** Rules, labels, column settings and form settings are all annotations on the field. You can [add your own](/packages/typescript/custom-annotations). The compiler reports an annotation that it does not know, and an argument of the wrong type.
- **You can add facts from another file.** The labels for a form can stand in a file of their own, [beside the model](/packages/typescript/ad-hoc-annotations), and also for a model from a package.
- **A model can travel.** A server can [send it to the browser](/packages/typescript/serialization), which then checks a form with the same rules.

The page [Atscript, Zod and class-validator](/packages/typescript/validation-comparison) compares the code for the same tasks, and [the benchmark](/packages/typescript/validation-benchmark) the speed.

## When to choose Atscript

- The same data goes through several layers: a request, a table, a form.
- You want forms, tables or endpoints made from the model instead of writing each of them.
- A Java server and a TypeScript client share their data types.
- You want labels and other facts beside the field, in a form that your own tools can read.

## When not to

- **You only check a few inputs.** A schema library is one import. Atscript needs a config file and a build step.
- **Your checks also reshape the data.** A Zod schema can [turn a value into something else](https://zod.dev/api#transforms) while it checks it. The validator of Atscript only answers whether the data is right. Before the check, Atscript can [trim texts and convert values such as `'2'` to `2`](/packages/typescript/clean-input), but not more.
- **You build types from other types.** Atscript has no generics, and nothing like `Pick` or `Omit` ([the full list](/packages/typescript/interfaces-types#what-typescript-has-and-atscript-has-not)).
- **You work with an editor other than VS Code.** The [extension](/packages/vscode/) is made for VS Code. Elsewhere you write `.as` files without completion, and see errors only when you run the compiler.
- **You want a big community.** Atscript is a small project. You will find few answers, courses or colleagues who know it already.

## Next steps

- [The Atscript Idea](/packages/typescript/idea): what goes into the model, and what does not
- [Quick Start](/packages/typescript/quick-start): your first model, in five minutes
- [Core Concepts](/packages/typescript/): the words that this documentation uses
