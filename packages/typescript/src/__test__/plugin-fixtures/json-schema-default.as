export interface Address {
    city: string
}

export interface Search {
    @meta.default '20'
    @expect.max 99
    size?: number

    other?: number

    @meta.default '20'
    name: string

    @meta.default 'false'
    open?: boolean

    @meta.default 'new'
    state?: 'new' | 'done'

    @meta.default '["a"]'
    tags?: string[]

    @meta.default '1.50'
    price?: decimal

    @meta.default '{"city":"Bonn"}'
    from?: Address

    to?: Address
}
