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

@meta.description 'An animal.'
@app.ask 'Ask for the name first.'
export interface Pet {
    name: string
}

@app.ask 'One visit per call.'
export interface Visit {
    @app.ask 'The animal that is ill.'
    ill: Pet

    @app.ask 'The animal that came along.'
    other: Pet

    third: Pet

    @app.ask 'Only if the owner says so.'
    maybe?: Pet

    pets: Pet[]

    @meta.description 'Why they came.'
    @app.ask 'Use the words of the owner.'
    @ui.literalLabel 'check', 'Check', 'Nothing is wrong.'
    reason: 'check' | 'ill'

    @app.ask 'In kilograms.'
    weight?: number

    plain: string
}

export interface Questions {
    @app.ask 'The first answer.'
    first: Json

    second: Json

    @app.ask 'The first box.'
    box: Shapes.box

    other: Shapes.box
}
