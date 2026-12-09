import { parsedDate, pastDate } from './date-answer.js'

const NOW = new Date('2026-11-05T10:00:00Z')

describe('date-answer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('parsedDate()', () => {
    test.each([
      ['1/11/2026', '2026-11-01'],
      ['01/02/2026', '2026-02-01'],
      ['31/3/2026', '2026-03-31']
    ])('reads D/M/YYYY: %j', (value, expected) => {
      // Arrange
      // Act
      const date = parsedDate(value)

      // Assert
      expect(date.toISOString().slice(0, 10)).toBe(expected)
    })

    test('refuses a two-digit year', () => {
      // Arrange
      // Act
      const date = parsedDate('1/11/26')

      // Assert
      expect(date).toBeUndefined()
    })

    test.each(['31/2/2026', '1/11', 'yesterday', '1-11-2026', '2026-11-01'])(
      'refuses a date that does not exist: %j',
      (value) => {
        // Arrange
        // Act
        const date = parsedDate(value)

        // Assert
        expect(date).toBeUndefined()
      }
    )
  })

  describe('pastDate()', () => {
    test.each(['5/11/2026', '4/11/2026', '1/1/2020'])(
      'takes a date of today or before: %j',
      (value) => {
        // Arrange
        const schema = pastDate()

        // Act
        const { error, value: taken } = schema.validate(value)

        // Assert
        expect(error).toBeUndefined()
        expect(taken).toBe(value)
      }
    )

    test.each([
      ['a date after today', '6/11/2026', 'future'],
      ['a date that does not exist', '31/2/2026', 'invalid'],
      ['a two digit year', '1/11/26', 'invalid']
    ])('refuses %s', (_description, value, code) => {
      // Arrange
      const schema = pastDate()

      // Act
      const { error } = schema.validate(value)

      // Assert
      expect(error.details[0].message).toBe(code)
    })

    test.each(['1/1/2025', '2/1/2025', '5/11/2026'])(
      'takes a date on or after the earliest: %j',
      (value) => {
        // Arrange
        const schema = pastDate('1/1/2025')

        // Act
        const { error } = schema.validate(value)

        // Assert
        expect(error).toBeUndefined()
      }
    )

    test.each(['31/12/2024', '1/1/2020'])(
      'refuses a date before the earliest: %j',
      (value) => {
        // Arrange
        const schema = pastDate('1/1/2025')

        // Act
        const { error } = schema.validate(value)

        // Assert
        expect(error.details[0].message).toBe('tooEarly')
      }
    )

    test.each(['', '   '])('takes %j as not given', (value) => {
      // Arrange
      const schema = pastDate()

      // Act
      const { error } = schema.validate(value)

      // Assert
      expect(error.details[0].type).toBe('any.required')
    })
  })
})
