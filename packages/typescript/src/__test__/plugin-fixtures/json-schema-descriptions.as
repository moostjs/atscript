@ui.literalLabel 'invoice', 'Invoice', 'Still to be paid.'
@ui.literalLabel 'receipt', 'Receipt', 'Already paid, for example in a shop.'
export type Kind = 'invoice' | 'receipt'

export interface Paper {
    @meta.label 'Kind'
    kind: Kind

    @meta.description 'What it was.'
    @ui.literalLabel 'receipt', 'Shop receipt'
    before?: Kind

    @ui.literalLabel 'receipt', 'Receipt', 'With a stamp.'
    stamped: Kind

    @ui.literalLabel 'open', 'Open'
    @ui.literalLabel 'sent', 'Sent'
    labels: 'open' | 'sent'

    @ui.literalLabel 'open', 'Open', 'Not sent yet.'
    @ui.literalLabel 'sent', 'Sent'
    state: 'open' | 'sent' | null

    maybe: Kind | null

    many: Kind[]

    @ui.literalLabel 'true', 'Paid', 'The money is there.'
    paid: boolean
}

export interface Shapes {
    box: { width: number }
}

export interface Uses {
    @meta.description 'The first box.'
    first: Shapes.box

    second: Shapes.box

    @meta.description 'The third box.'
    third: Shapes.box
}

export type Json = string | Json[]

export interface Answers {
    @meta.description 'The first answer.'
    first: Json

    second: Json
}
