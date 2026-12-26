export interface Address {
    street: string
    city: string
}

export interface Partner {
    @normalize.trim
    @expect.minLength 2
    name: string

    address: Address
}

export interface ByName {
    @normalize.lowercase
    handle: string
    name: string
}

export interface ByCode {
    @normalize.uppercase
    @expect.maxLength 2
    handle: string
}

export type Lookup = ByName | ByCode
