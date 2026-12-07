import { getMessage } from './messages.js'

describe('getMessage()', () => {
  test('words a missing movement type', () => {
    // Arrange
    // Act
    const result = getMessage({ field: 'movementType', code: 'required' })

    // Assert
    expect(result).toBe('Select if this is an on or off movement')
  })

  test('throws for a result it has no words for', () => {
    // Arrange
    // Act
    // Assert
    expect(() => getMessage({ field: 'movementType', code: 'other' })).toThrow(
      'No message for movementType other'
    )
  })
})
