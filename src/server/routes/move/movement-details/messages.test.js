import { getMessage } from './messages.js'

describe('movement details messages', () => {
  test.each([
    ['earTagNumber', 'noAnimals', 1, 'Enter at least one ear tag number'],
    ['earTagNumber', 'required', 2, 'Enter the ear tag number for animal 2'],
    [
      'earTagNumber',
      'tooLong',
      3,
      'Ear tag number for animal 3 must be 15 characters or fewer'
    ],
    [
      'earTagNumber',
      'duplicate',
      2,
      'The ear tag number for animal 2 has already been added to this movement'
    ],
    [
      'earTagNumber',
      'notOnHolding',
      1,
      'The animal ear tag number you have entered for animal 1 is not registered on your holding'
    ],
    [
      'earTagNumber',
      'alreadyOnHolding',
      4,
      'The animal ear tag number you have entered for animal 4 is already registered on your holding'
    ],
    [
      'earTagNumber',
      'notRegistered',
      5,
      'The animal ear tag number you have entered for animal 5 is not registered'
    ],
    ['movementDate', 'required', 2, 'Enter the movement date for animal 2'],
    [
      'movementDate',
      'invalid',
      3,
      'Movement date for animal 3 must be a real date, for example 27/3/2026'
    ],
    [
      'movementDate',
      'future',
      1,
      'Movement date for animal 1 must be today or in the past'
    ],
    [
      'movementDate',
      'tooEarly',
      1,
      'Movement date for animal 1 must be the same as or after 1 January 2025'
    ]
  ])('%s %s for animal %i reads %s', (field, code, row, expected) => {
    // Act
    const result = getMessage(field, code, row)

    // Assert
    expect(result).toBe(expected)
  })

  test('throws for an unknown code', () => {
    // Act
    const act = () => getMessage('movementDate', 'tooLong', 1)

    // Assert
    expect(act).toThrow('No message for movementDate tooLong')
  })

  test('throws for an unknown field', () => {
    // Act
    const act = () => getMessage('breed', 'required', 1)

    // Assert
    expect(act).toThrow('No message for breed required')
  })
})
