import { Extra, Plain } from './base'

@expect.unknownProps 'strip'
export interface Meta {
    a?: number
    in?: Plain
}

@expect.unknownProps 'ignore'
export interface Open {
    a?: number
    in?: Plain
}

@expect.unknownProps 'error'
export interface Closed {
    a?: number
    in?: Plain
}

export interface Fields {
    type?: Meta

    @expect.unknownProps 'strip'
    strip?: Plain

    @expect.unknownProps 'ignore'
    open?: Plain

    @expect.unknownProps 'error'
    closed?: Plain

    @expect.unknownProps 'error'
    other?: Meta

    @expect.unknownProps 'strip'
    inline?: {
        a?: number
        in?: { a?: number }
    }

    plain?: Plain
    list?: Meta[]
    pair?: [Meta, Plain]
    imported?: Extra
    maybe?: Meta | null
}

export interface Counted {
    @expect.minKeys 1
    @expect.maxKeys 1
    @expect.unknownProps 'strip'
    strip?: Plain

    @expect.minKeys 1
    @expect.maxKeys 1
    @expect.unknownProps 'ignore'
    open?: Plain

    @expect.minKeys 1
    @expect.maxKeys 1
    meta?: Meta | null
}

@expect.unknownProps 'strip'
export interface Patterned {
    a?: number
    [/^x/]: number
}

export interface Child extends Meta {
    b?: number
}

export type Mixed = Meta & { b?: number }

export type Alias = Meta

export interface Left {
    a: number
}

export interface Right {
    a: number
    b?: number
    in?: Meta
}

@expect.unknownProps 'strip'
export interface Loose {
    a: number
    c?: number
}

export interface Unions {
    // (the strict ones first, the tolerant one takes the rest)
    last?: Left | Right | Loose
    first?: Loose | Right
    nested?: { x: Right } | { x: Loose }
    kind?: CatLike | DogLike
}

@expect.unknownProps 'strip'
export interface CatLike {
    kind: 'cat'
    a?: number
}

export interface DogLike {
    kind: 'dog'
    a?: number
}

@expect.unknownProps 'strip'
export interface Tree {
    a?: number
    in?: Tree
    @expect.unknownProps 'error'
    strict?: Tree
}

export interface Again {
    a?: number
    @expect.unknownProps 'ignore'
    in?: Again
}

export interface Edited {
    x?: Plain
    y?: Meta
}

annotate Edited {
    @expect.unknownProps 'strip'
    x
    @expect.unknownProps 'error'
    y
}

export annotate Plain as Renamed {
    @meta.label 'Renamed'
}

@expect.unknownProps 'strip'
export annotate Plain as Tolerant {
    @meta.label 'a'
    a
}

@expect.unknownProps 'strip'
export interface Lower {
    @normalize.lowercase
    code: string
}

export interface Upper {
    @normalize.uppercase
    @expect.maxLength 2
    code: string
}

export interface Codes {
    value: Lower | Upper
}
