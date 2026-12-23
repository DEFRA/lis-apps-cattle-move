import { DIRECTIONS, OFF_MOVEMENT, ON_MOVEMENT } from './direction.js'

describe('direction', () => {
  test('the directions are off and on', () => {
    // Arrange
    // Act
    // Assert
    expect(OFF_MOVEMENT).toBe('off')
    expect(ON_MOVEMENT).toBe('on')
    expect(DIRECTIONS).toEqual(['off', 'on'])
  })
})
