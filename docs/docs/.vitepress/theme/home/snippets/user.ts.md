```ts:no-line-numbers
export declare class User {
  id: number
  email: string
  name: string
  plan: "free" | "pro"

  static validator: () => Validator<typeof User>
  static toJsonSchema: () => any
}
```
