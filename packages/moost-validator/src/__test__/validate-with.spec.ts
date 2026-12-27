import path from 'path'

import { prepareFixtures } from '@atscript/typescript/test-utils'
import { Body, MoostHttp, Patch, Post } from '@moostjs/event-http'
import { Controller, getMoostMate, Moost } from 'moost'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { UseValidatorPipe, ValidateWith, validationErrorTransform, validatorPipe } from '../index'

const rootDir = path.join(__dirname, 'fixtures')

/** The type of a parameter (the models are loaded in `beforeAll`: no `design:paramtypes`). */
const OfType = (type: unknown) => getMoostMate().decorate('type', type as never)

let Partner: any
let Lookup: any

beforeAll(async () => {
  await prepareFixtures({ rootDir, entries: ['validate-with.as'] })
  ;({ Partner, Lookup } = await import(path.join(rootDir, 'validate-with.as.js')))
})

let apps = 0

/**
 * An app without a port: sends `body` to its handlers, returns the answer or the paths of the
 * errors. All apps of a process share one router: each has a prefix of its own.
 */
async function serve(...globalPipes: any[]) {
  const prefix = `/app${++apps}`
  const app = new Moost()
  const http = app.adapter(new MoostHttp())
  app.applyGlobalPipes(...globalPipes)
  app.applyGlobalInterceptors(validationErrorTransform())
  app.registerControllers([prefix, partners()])
  await app.init()
  return async (method: string, url: string, body: unknown) => {
    const response = await http.request(prefix + url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const answer: any = await response!.json()
    return response!.status < 300 ? answer : answer.errors.map((e: any) => e.path)
  }
}

function partners() {
  @Controller()
  class Partners {
    @Post('')
    create(@Body() @OfType(Partner) partner: unknown) {
      return { got: partner }
    }

    @Patch('')
    change(@Body() @ValidateWith({ partial: true }) @OfType(Partner) change: unknown) {
      return { got: change }
    }

    // (the other order)
    @Patch('deep')
    deep(@ValidateWith({ partial: 'deep' }) @Body() @OfType(Partner) change: unknown) {
      return { got: change }
    }

    @Patch('lookup')
    lookup(@Body() @ValidateWith({ partial: true }) @OfType(Lookup) change: unknown) {
      return { got: change }
    }

    @Patch('twice')
    @UseValidatorPipe()
    @UseValidatorPipe({ unknownProps: 'strip' })
    twice(@Body() @ValidateWith({ partial: true }) @OfType(Partner) change: unknown) {
      return { got: change }
    }
  }
  return Partners
}

describe('@ValidateWith', () => {
  it('changes the options of a global pipe for its parameter only', async () => {
    const send = await serve(validatorPipe())
    // the same model, both handlers, in any order
    expect(await send('PATCH', '', { name: ' Ann ' })).toEqual({ got: { name: 'Ann' } })
    expect(await send('POST', '', { name: 'Ann' })).toEqual(['address'])
    expect(await send('PATCH', '', {})).toEqual({ got: {} })
    expect(await send('POST', '', {})).toEqual(['name', 'address'])
  })

  it('keeps the rules of the fields that are there', async () => {
    const send = await serve(validatorPipe())
    expect(await send('PATCH', '', { name: 'A' })).toEqual(['name'])
    expect(await send('PATCH', '', { other: 1 })).toEqual(['other'])
    expect(await send('PATCH', '', { address: { city: 'Rome' } })).toEqual(['address.street'])
  })

  it("takes `partial: 'deep'`, before or after the decorator that reads the value", async () => {
    const send = await serve(validatorPipe())
    const change = { address: { city: 'Rome' } }
    expect(await send('PATCH', '/deep', change)).toEqual({ got: change })
  })

  it('cleans the value with the same options', async () => {
    // (as a partial change, `{ handle }` is a ByName)
    const send = await serve(validatorPipe())
    expect(await send('PATCH', '/lookup', { handle: 'Abc' })).toEqual({
      got: { handle: 'abc' },
    })
  })

  it('adds to the options of each pipe', async () => {
    const send = await serve(validatorPipe({ unknownProps: 'strip' }))
    expect(await send('PATCH', '', { name: 'Ann', other: 1 })).toEqual({ got: { name: 'Ann' } })
  })

  it('is used by every pipe', async () => {
    const send = await serve(validatorPipe({ unknownProps: 'ignore' }))
    expect(await send('PATCH', '/twice', { name: 'Ann' })).toEqual({
      got: { name: 'Ann' },
    })
    expect(await send('PATCH', '/twice', { other: 1 })).toEqual(['other'])
  })

  it('without a global pipe: works with the pipe of the handler, checks nothing by itself', async () => {
    const send = await serve()
    expect(await send('PATCH', '/twice', { name: 'Ann' })).toEqual({
      got: { name: 'Ann' },
    })
    expect(await send('PATCH', '/twice', { name: 'A' })).toEqual(['name'])
    expect(await send('PATCH', '', { name: 'A' })).toEqual({ got: { name: 'A' } })
  })

  it('makes one validator per type and options', async () => {
    const factory = vi.spyOn(Partner, 'validator')
    const send = await serve(validatorPipe())
    for (let i = 0; i < 3; i++) {
      await send('PATCH', '', { name: 'Ann' })
      await send('POST', '', { name: 'Ann' })
    }
    expect(factory.mock.calls).toEqual([[{ partial: true }], [undefined]])
    factory.mockRestore()
  })

  it('merges the options once, not for each value', async () => {
    let reads = 0
    const options = {
      get partial() {
        reads++
        return true
      },
    }
    const pipe = validatorPipe({ unknownProps: 'strip' })
    const metas: any = { targetMeta: { type: Lookup, validateWith: options } }
    // WHY: the validators of the union branches are kept by the object of the options
    expect(pipe({ handle: 'Abc', other: 1 }, metas, 'PARAM')).toEqual({ handle: 'abc' })
    expect(pipe({ handle: 'DEF' }, metas, 'PARAM')).toEqual({ handle: 'def' })
    expect(reads).toBe(1)
  })
})
