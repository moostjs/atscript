import type { TPrimitiveConfig } from '../parser/nodes'

const IPV4_PATTERN =
  '^((25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]\\d|\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d{2}|[1-9]\\d|\\d)$'
const IPV6_PATTERN =
  '^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|' +
  // (an IPv4 address in the last two groups: `::ffff:127.0.0.1`)
  '(([0-9a-fA-F]{1,4}:){6}|([0-9a-fA-F]{1,4}:){5}:|([0-9a-fA-F]{1,4}:){4}(:[0-9a-fA-F]{1,4})?:|([0-9a-fA-F]{1,4}:){3}(:[0-9a-fA-F]{1,4}){0,2}:|([0-9a-fA-F]{1,4}:){2}(:[0-9a-fA-F]{1,4}){0,3}:|[0-9a-fA-F]{1,4}:(:[0-9a-fA-F]{1,4}){0,4}:|:(:[0-9a-fA-F]{1,4}){0,5}:)' +
  `${IPV4_PATTERN.slice(1, -1)})$`

/** `yyyy-mm-dd`, only days of the Gregorian calendar: a regex that knows the leap years. */
const DAY_PATTERN =
  '^(?:\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|02-(?:0[1-9]|1\\d|2[0-8]))|' +
  // (29 February: a year divisible by 4, a century by 400)
  '(?:\\d{2}(?:0[48]|[2468][048]|[13579][26])|(?:[02468][048]|[13579][26])00)-02-29)$'

const positive: Partial<TPrimitiveConfig> = {
  documentation: 'Number that greater than or equal to zero.',
  annotations: { 'expect.min': 0 },
}

const negative: Partial<TPrimitiveConfig> = {
  documentation: 'Number that less than or equal to zero.',
  annotations: { 'expect.max': 0 },
}

const positiveOrNegative = {
  positive,
  negative,
}

export const primitives: Record<string, TPrimitiveConfig> = {
  never: {
    documentation: 'Represents impossible type.',
  },

  string: {
    type: 'string',
    documentation: 'Represents textual data.',
    extensions: {
      email: {
        documentation: 'Represents an email address.',
        annotations: {
          'expect.pattern': {
            // (one way to match: the separating dot is the domain's first after its first character)
            pattern: '^[^\\s@]+@[^\\s@][^\\s@.]*\\.[^\\s@]+$',
            message: 'Invalid email format.',
          },
        },
      },
      phone: {
        documentation: 'Represents an phone number.',
        annotations: {
          'expect.pattern': {
            pattern: '^\\+?[0-9\\s-]{10,15}$',
            message: 'Invalid phone number format.',
          },
        },
      },
      date: {
        documentation:
          'Represents a date string: 2026-03-01, 03/01/2026, 01-03-2026 or 1 March 2026. ' +
          'Whether the day exists is not checked: use `string.day` for that.',
        annotations: {
          // multiple expect.pattern entries are conjunctive (all must match),
          // so alternative formats live in a single alternation regex
          'expect.pattern': {
            // YYYY-MM-DD | MM/DD/YYYY | DD-MM-YYYY | D Month YYYY
            pattern:
              '^(?:\\d{4}-\\d{2}-\\d{2}|\\d{2}/\\d{2}/\\d{4}|\\d{2}-\\d{2}-\\d{4}|\\d{1,2} [A-Za-z]+ \\d{4})$',
            message: 'Invalid date format.',
          },
        },
      },
      day: {
        documentation:
          'Represents a calendar day as `yyyy-mm-dd`. The day must exist: 2026-02-31 is refused.',
        annotations: {
          'expect.pattern': {
            pattern: DAY_PATTERN,
            message: 'Expected a real day such as 2026-12-31.',
          },
        },
      },
      isoDate: {
        documentation: 'Represents a date string in ISO format.',
        annotations: {
          'expect.pattern': {
            // ISO 8601, UTC ("Z") or numeric timezone offset
            pattern:
              '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$',
            message: 'Invalid ISO date format.',
          },
        },
      },
      uuid: {
        documentation: 'Represents a UUID.',
        annotations: {
          'expect.pattern': {
            pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
            flags: 'i',
            message: 'Invalid UUID format.',
          },
        },
      },
      url: {
        documentation: 'Represents a URL.',
        annotations: {
          'expect.pattern': {
            pattern: '^https?:\\/\\/[^\\s]+$',
            message: 'Invalid URL format.',
          },
        },
      },
      ipv4: {
        documentation: 'Represents an IPv4 address.',
        annotations: {
          'expect.pattern': {
            pattern: IPV4_PATTERN,
            message: 'Invalid IPv4 address.',
          },
        },
      },
      ipv6: {
        documentation: 'Represents an IPv6 address.',
        annotations: {
          'expect.pattern': {
            pattern: IPV6_PATTERN,
            flags: 'i',
            message: 'Invalid IPv6 address.',
          },
        },
      },
      ip: {
        documentation: 'Represents an IP address (IPv4 or IPv6).',
        annotations: {
          'expect.pattern': {
            pattern: `^(?:${IPV4_PATTERN.slice(1, -1)}|${IPV6_PATTERN.slice(1, -1)})$`,
            flags: 'i',
            message: 'Invalid IP address.',
          },
        },
      },
      char: {
        documentation: 'Represents a single character.',
        annotations: { 'expect.minLength': 1, 'expect.maxLength': 1 },
      },
      required: {
        documentation: 'Non-empty string that contains at least one non-whitespace character.',
        annotations: { 'meta.required': true },
      },
      trimmed: {
        documentation:
          'String with leading and trailing whitespace removed before validation (`@normalize.trim`).',
        annotations: { 'normalize.trim': true },
      },
    },
  },

  number: {
    type: 'number',
    documentation:
      'A JS number (IEEE 754 double): integers are exact up to 2^53, fractions are binary ' +
      '(0.1 + 0.2 is not 0.3). Use `decimal` for exact decimals and `long` for 64-bit integers.',
    extensions: {
      ...positiveOrNegative,
      single: {
        extensions: positiveOrNegative,
        documentation: 'Represents a single-precision floating-point number.',
      },
      double: {
        extensions: positiveOrNegative,
        documentation: 'Represents a double-precision floating-point number.',
      },
      int: {
        documentation: 'Represents an integer number.',
        annotations: { 'expect.int': true },
        extensions: {
          ...positiveOrNegative,
          int8: {
            tags: ['int8'],
            documentation: 'Signed 8-bit integer (-128 to 127).',
            annotations: { 'expect.min': -128, 'expect.max': 127 },
          },
          int16: {
            tags: ['int16'],
            documentation: 'Signed 16-bit integer (-32768 to 32767).',
            annotations: { 'expect.min': -32768, 'expect.max': 32767 },
          },
          int32: {
            tags: ['int32'],
            documentation: 'Signed 32-bit integer.',
            annotations: { 'expect.min': -2147483648, 'expect.max': 2147483647 },
          },
          int64: {
            tags: ['int64'],
            documentation:
              'Signed 64-bit integer (clamped to JS safe integer range). Use `long` beyond 2^53.',
            annotations: {
              'expect.min': Number.MIN_SAFE_INTEGER,
              'expect.max': Number.MAX_SAFE_INTEGER,
            },
          },
          uint8: {
            tags: ['uint8'],
            documentation: 'Unsigned 8-bit integer (0 to 255).',
            annotations: { 'expect.min': 0, 'expect.max': 255 },
            extensions: {
              byte: {
                tags: ['byte'],
                documentation: 'Byte value (alias for uint8).',
              },
            },
          },
          uint16: {
            tags: ['uint16'],
            documentation: 'Unsigned 16-bit integer (0 to 65535).',
            annotations: { 'expect.min': 0, 'expect.max': 65535 },
            extensions: {
              port: {
                tags: ['port'],
                documentation: 'Network port number (0 to 65535).',
              },
            },
          },
          uint32: {
            tags: ['uint32'],
            documentation: 'Unsigned 32-bit integer (0 to 4294967295).',
            annotations: { 'expect.min': 0, 'expect.max': 4294967295 },
          },
          uint64: {
            tags: ['uint64'],
            documentation:
              'Unsigned 64-bit integer (clamped to JS safe integer range). Use `long` beyond 2^53.',
            annotations: { 'expect.min': 0, 'expect.max': Number.MAX_SAFE_INTEGER },
          },
        },
      },
      timestamp: {
        documentation: 'Represents a timestamp.',
        annotations: { 'expect.int': true },
        extensions: {
          created: {
            documentation: 'Timestamp auto-set on creation. Auto-applies @db.default.now.',
            tags: ['created'],
            annotations: { 'db.default.now': true },
          },
          updated: {
            documentation:
              'Timestamp auto-set on creation and on every update. Auto-applies @db.default.now and @db.onUpdate.now.',
            tags: ['updated'],
            annotations: { 'db.default.now': true, 'db.onUpdate.now': true },
          },
        },
      },
    },
  },

  decimal: {
    type: 'decimal',
    documentation:
      'Decimal number stored as string to preserve precision. Use with @db.column.precision.',
  },

  long: {
    type: 'long',
    documentation:
      'Signed 64-bit integer (-9223372036854775808 to 9223372036854775807), kept as its decimal ' +
      'text ("9007199254740993") so every value is exact in every language (Java long, Python ' +
      'int). For ids and counters a JS number holds, use number.int.int64.',
  },

  boolean: {
    type: 'boolean',
    documentation: 'Represents true/false values.',
    extensions: {
      required: {
        documentation: 'Boolean that must be true. Useful for checkboxes like "accept terms".',
        annotations: { 'meta.required': true },
      },
      true: {
        documentation: 'Represents a true value.',
      },
      false: {
        documentation: 'Represents a false value.',
      },
    },
  },

  null: {
    type: 'null',
    documentation: 'Represents NULL value.',
  },

  void: {
    type: 'void',
    documentation: 'Represents no value.',
  },

  undefined: {
    type: 'void',
    documentation: 'Represents no value.',
  },

  unknown: {
    type: 'any',
    documentation:
      'Any value (an opaque value: JSON data of any shape). Not checked by the validator; ' +
      'JSON Schema `{}`; TypeScript `unknown`.',
  },

  phantom: {
    type: 'phantom',
    documentation:
      'Phantom type. Does not affect the data type, validation, or schema. Discoverable via runtime type traversal.',
  },
}
