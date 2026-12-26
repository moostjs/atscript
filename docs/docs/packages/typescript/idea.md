# The Atscript Idea: What Goes Into the Model, What Does Not

**Say everything that is true about a piece of data once, in its `.as` model.** Its shape and type, its label and meaning, how it is stored, what is allowed. Every layer reads it from there: the table, the API, the checks, the form, the list, the access rights, the tool that you give to an AI.

So each time you write something about a field by hand (a type, a check, a label, a list of choices, a format, a schema), stop and ask three questions:

1. **Does Atscript say this already?** Then take it from the model.
2. **If not, why not?** It is left out on purpose, it is a meaning of your own app, or it is missing.
3. **If it is missing, could it be there?** Then ask for it.

## Where things go

| What you want to say | Where it goes |
| --- | --- |
| It is true about one field, in any app: a label, a limit, a format, a column | a built-in [annotation](/packages/typescript/annotations-reference) or [type](/packages/typescript/primitives-reference) |
| It is true about one field, but only in your kind of app: a tax number, an octane rating | [a type](/packages/typescript/custom-primitives) or [an annotation](/packages/typescript/custom-annotations) of your own, in the configuration of your app |
| A rule about several fields or rows: "the end is not before the start" | your code: [`checkWrite`](https://db.atscript.dev/http/write-rules#cross-field-rule) in the database controller, and [the code of your form](https://ui.atscript.dev/forms/validation#compare-two-fields). **This is on purpose:** it keeps the language simple |
| What happens next, and who has to agree | a [workflow](https://moost.org/wf/), or your service |
| How it looks | your components, or ours. The logic of forms and tables comes from the model in both cases |
| A new way into the app: HTTP, a command line, WebSocket | an [adapter of Moost](https://moost.org/moost/custom-adapters). It uses the same models, checks and guards |

**When is an annotation of your own worth it?** When something reads it: a check, a form, a table, a report. If nothing reads it, a comment is enough.

## You are leaving the model when

- the label of a field stands in two files
- a list of choices in TypeScript repeats a union of the model
- you write a second type or schema for the same data, for a request, a form or an AI tool
- you divide an amount by 100 yourself
- a form keeps its own list of errors
- you write a form or a list by hand because the design is your own

## When something is missing

Do not build your way around it in silence. Write down what the model should say, and what each layer would do with it, from the table to the screen. [Open an issue](https://github.com/moostjs/atscript/issues) with that. Until it is there, take the smallest workaround, in one place, with a note that says what it waits for.

## Next steps

- [Quick Start](/packages/typescript/quick-start): your first model, in five minutes
- [Rules about several fields](/packages/typescript/validation-rules#rules-about-several-fields): where to write them
- [Custom Annotations](/packages/typescript/custom-annotations): a meaning of your own app
