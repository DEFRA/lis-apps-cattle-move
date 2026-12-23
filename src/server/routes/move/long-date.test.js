import { longMovementDate } from './long-date.js'

describe('long movement date', () => {
  test('writes a typed date out in full', () => {
    // Act
    const text = longMovementDate('26/11/2026')

    // Assert
    expect(text).toBe('26 November 2026')
  })

  test('leaves a date that does not parse as typed', () => {
    // Act
    const text = longMovementDate('x')

    // Assert
    expect(text).toBe('x')
  })
})
