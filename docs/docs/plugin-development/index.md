# Plugin Development

A plugin teaches Atscript something new: an annotation, a type, or another file to generate from your models. It is an object with a name and a few functions, called hooks. Atscript calls them while it reads and builds the `.as` files.

You need one when your app has a rule or a fact that the built-in annotations cannot say, or when your models should become something other than TypeScript. For one annotation or type that you use in a single app, the config file is enough: see [Custom Annotations](/packages/typescript/custom-annotations) and [Custom Primitives](/packages/typescript/custom-primitives).

## A first plugin

This plugin adds the annotation `@api.deprecated`:

```ts
// plugins/api.ts
import { AnnotationSpec, createAtscriptPlugin } from '@atscript/core'

export const apiPlugin = () =>
  createAtscriptPlugin({
    name: 'api',
    config() {
      return {
        annotations: {
          api: {
            deprecated: new AnnotationSpec({
              description: 'The field will go away. Say what to use instead.',
              nodeType: ['prop'],
              argument: { name: 'message', type: 'string' },
            }),
          },
        },
      }
    },
  })
```

`createAtscriptPlugin()` gives back the object as it is. It is there so that TypeScript checks the hooks. Add the plugin to the config:

```ts
// atscript.config.ts
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'
import { apiPlugin } from './plugins/api'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts(), apiPlugin()],
})
```

Now every model can use it. The editor completes the name and shows the description, and a wrong use is an error:

```atscript
// src/order.as
export interface Order {
    id: string.uuid

    @api.deprecated 'Use discounts instead'
    coupon?: string
}
```

After `npx asc -f dts,js` your code reads the value like that of any other annotation, with its type:

```ts
// src/deprecated.ts
import { Order } from './order.as.js'

for (const [name, field] of Order.type.props) {
  const message = field.metadata.get('api.deprecated')
  if (message) {
    console.log(`${name}: ${message}`) // coupon: Use discounts instead
  }
}
```

## What you can add

| You want to | Read |
| --- | --- |
| add an annotation | [Custom Annotations](./annotation-system), and [its arguments](./annotation-arguments) |
| decide what happens when a type with your annotation is reused | [What an Annotation Passes On](./annotation-inheritance) |
| refuse a wrong use of it | [Check Where an Annotation Is Used](./annotation-checks) |
| complete its arguments in the editor | [Completion and Navigation in Arguments](./editor-support) |
| add a type such as `geo.latitude` | [Custom Primitives](./primitives-type-tags) |
| generate files from the models | [Write a Code Generator](./code-generation) |
| generate `.as` files from another source, such as an OpenAPI document | [Generate `.as` Files](./generate-models) |

Then [test the plugin](./testing-plugins), and [use and publish it](./tooling-integration).

To look something up:

- [Plugin Hooks](./plugin-hooks): every hook, when it runs and who calls it
- [The Parsed Document](./document-api): what a hook can ask about a model
- [Runtime Metadata](./runtime-metadata): how the metadata of the generated types works when you write to it

To support Atscript in another language:

- [Validation Specification](./validation-spec): how data is checked
- [Served Types Specification](./served-types-spec): how a type looks as JSON
