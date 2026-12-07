import { movementTypeSchema } from './movement-type.js'

describe('movementTypeSchema', () => {
  test.each([
    ['accepts on', 'on'],
    ['accepts off', 'off']
  ])('%s', (_description, movementType) => {
    // Arrange
    const answers = { movementType }

    // Act
    const { error, value } = movementTypeSchema.validate(answers)

    // Assert
    expect(error).toBeUndefined()
    expect(value.movementType).toBe(movementType)
  })

  test.each([
    ['blank', ''],
    ['only spaces', '   '],
    ['neither on nor off', 'sideways'],
    ['missing', undefined]
  ])('anything else is required: %s', (_description, movementType) => {
    // Arrange
    const answers = { movementType }

    // Act
    const { error } = movementTypeSchema.validate(answers)

    // Assert
    expect(error.details).toEqual([
      expect.objectContaining({ path: ['movementType'], message: 'required' })
    ])
  })
})
