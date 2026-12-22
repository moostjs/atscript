import { isIP } from 'node:net'

import { describe, expect, it } from 'vitest'

import { primitives } from '../defaults/primitives'

/** The shipped pattern of `string.<name>`, as the validators compile it. */
function patternOf(name: string): RegExp {
  const { pattern, flags } = primitives.string.extensions![name].annotations!['expect.pattern'] as {
    pattern: string
    flags?: string
  }
  return new RegExp(pattern, flags)
}

describe('string.email', () => {
  const email = patternOf('email')

  it('accepts `x@y.z` without spaces, `@` or empty parts: every string up to length 8', () => {
    // (the rule spelled out: one `@`, something before it, a dot inside the rest)
    const reference = (s: string) => {
      const [local, domain, ...more] = s.split('@')
      return (
        !s.includes(' ') &&
        more.length === 0 &&
        local.length > 0 &&
        domain !== undefined &&
        domain.slice(1, -1).includes('.')
      )
    }
    let count = 0
    const wrong: string[] = []
    let level = ['']
    for (let length = 0; length <= 8; length++) {
      for (const s of level) {
        count++
        if (email.test(s) !== reference(s)) {
          wrong.push(s)
        }
      }
      level = length < 8 ? level.flatMap(s => ['a', '.', '@', ' '].map(c => s + c)) : []
    }
    expect(count).toBe(87_381)
    expect(wrong).toEqual([])
  })

  it('takes linear time on a long input that does not match', () => {
    for (const input of [
      `a@${'.'.repeat(100_000)}@`,
      `a@${'a.'.repeat(50_000)}@`,
      `a@${'a'.repeat(100_000)}@`,
      `${'a'.repeat(100_000)}`,
    ]) {
      const started = performance.now()
      expect(email.test(input)).toBe(false)
      expect(performance.now() - started).toBeLessThan(500)
    }
  })
})

describe('string.ip', () => {
  const ip = patternOf('ip')

  it.each([
    '1.2.3.4',
    '0.0.0.0',
    '255.255.255.255',
    '::',
    '::1',
    'fe80::1',
    '2001:db8:85a3:0:0:8a2e:370:7334',
    '2001:DB8::A',
    '::ffff:127.0.0.1',
    '::1.2.3.4',
    '64:ff9b::1.2.3.4',
    '1:2:3:4:5:6:1.2.3.4',
  ])('accepts %s', value => {
    expect(ip.test(value)).toBe(true)
    expect(patternOf(value.includes(':') ? 'ipv6' : 'ipv4').test(value)).toBe(true)
  })

  it.each([
    '',
    '1.2.3',
    '256.1.1.1',
    '1.2.3.4.5',
    '1.2.3.4; rm -rf /',
    'evil.1.2.3.4.example.com',
    'not an ip ::',
    ':: 1.2.3.4',
    ' 1.2.3.4',
    '1.2.3.4 ',
    '1.2.3.4\n5.6.7.8',
    '2001:db8::1/64',
    '1::2::3',
    '::ffff:256.0.0.1',
    '1.2.3.4::',
    '1:2:3:4:5:6:7:1.2.3.4',
    'fe80::1%eth0',
  ])('rejects %j', value => {
    expect(ip.test(value)).toBe(false)
  })

  it('agrees with `net.isIP` on generated addresses and near misses', () => {
    let seed = 7
    const random = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
      return Math.floor((seed / 2_147_483_648) * n)
    }
    const v4 = () =>
      Array.from({ length: random(8) === 0 ? 3 + random(3) : 4 }, () => random(280)).join('.')
    const groups = (n: number) =>
      Array.from({ length: n }, () => random(0x1_00_00).toString(16)).join(':')
    const [ipv4, ipv6] = [patternOf('ipv4'), patternOf('ipv6')]
    const found = { 0: 0, 4: 0, 6: 0 }
    const wrong: string[] = []
    for (let i = 0; i < 100_000; i++) {
      const head = groups(random(9))
      const tail = [groups(random(5)), v4()].slice(random(2), 1 + random(2)).filter(Boolean)
      let s = random(6) === 0 ? v4() : [head, ...tail].join(random(3) === 0 ? ':' : '::')
      if (random(4) === 0) {
        // (one character changed, added or dropped)
        const at = random(s.length + 1)
        s = s.slice(0, at) + ':.0fg1'.charAt(random(7)) + s.slice(at + random(2))
      }
      const kind = isIP(s) as 0 | 4 | 6
      found[kind]++
      if (
        ip.test(s) !== kind > 0 ||
        ipv4.test(s) !== (kind === 4) ||
        ipv6.test(s) !== (kind === 6)
      ) {
        wrong.push(s)
      }
    }
    expect(wrong).toEqual([])
    expect(Math.min(...Object.values(found))).toBeGreaterThan(5000)
  })

  it('takes linear time on a long input that does not match', () => {
    for (const input of [
      '1:'.repeat(50_000),
      ':'.repeat(100_000),
      '1.'.repeat(50_000),
      'f'.repeat(100_000),
    ]) {
      const started = performance.now()
      expect(ip.test(input)).toBe(false)
      expect(performance.now() - started).toBeLessThan(200)
    }
  })
})
