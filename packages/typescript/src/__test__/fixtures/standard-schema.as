@normalize.trim
@normalize.lowercase
export type Email = string.email

export interface Line {
    sku: string

    @expect.min 1
    qty: number.int
}

export interface Cat {
    kind: 'cat'
    lives: number
}

export interface Dog {
    kind: 'dog'
    'nick.name': string
}

export type Pet = Cat | Dog

export interface Circle {
    radius: number
}

export interface Square {
    side: number
}

export interface Tagged {
    'my.kind': 'a'
    a: string
}

export interface Labeled {
    'my.kind': 'b'
    b: string
}

export interface User {
    email: Email

    @expect.minLength 2
    name: string

    lines: Line[]

    @meta.default 'user'
    role: 'user' | 'admin'

    prices: { [*]: number }

    'first.name'?: string

    pet?: Pet

    shape?: Circle | Square

    pair?: [string, number]

    extra?: unknown
}

export type Users = User[]

export type Id = string | number

export type TaggedOrLabeled = Tagged | Labeled

@emit.jsonSchema
export interface Described {
    @meta.label 'Your name'
    @expect.minLength 2
    name: string

    line?: Line

    pair: [string, Line]

    pet: Cat | Dog

    // (names of schema keywords, as fields)
    items: string[]
    discriminator: string
}
