```atscript:no-line-numbers readers
@db.table 'users' // db
export interface User { // ts

  @meta.id // db
  @db.default.increment // db
  @ui.form.hidden // form
  id: number.int // ts check db json

  @meta.label 'Email' // json form
  @db.index.unique // db
  email: string.email // ts check db json form

  @meta.label 'Name' // json form
  @expect.minLength 2 // check json form
  name: string // ts check db json form

  @meta.label 'Plan' // json form
  @db.default 'free' // db
  plan: 'free' | 'pro' // ts check db json form
}
```
