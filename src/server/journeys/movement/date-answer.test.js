import { parsedDate } from './date-answer.js'

const NOW = new Date('2026-11-05T10:00:00Z')

describe('parsedDate()', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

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
