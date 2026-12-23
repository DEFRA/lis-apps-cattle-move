import { getMessage } from './messages.js'

describe('getMessage', () => {
  test.each([
    ['movementDate', 'required', 'Enter the movement date'],
    [
      'movementDate',
      'invalid',
      'Movement date must be a real date, for example 27/3/2026'
    ],
    ['movementDate', 'future', 'Movement date must be today or in the past'],
    [
      'movementDate',
      'tooEarly',
      'Movement date must be on or after 1 January 2025'
    ],
    ['earTagNumber', 'required', 'Enter the ear tag number'],
    [
      'earTagNumber',
      'tooLong',
      'Ear tag number must be 15 characters or fewer'
    ],
    [
      'earTagNumber',
      'duplicate',
      'This ear tag number has already been added to this movement'
    ],
    [
      'earTagNumber',
      'notOnHolding',
      'The animal ear tag number you have entered is not registered on your holding'
    ],
    [
      'earTagNumber',
      'alreadyOnHolding',
      'The animal ear tag number you have entered is already registered on your holding'
    ],
    [
      'earTagNumber',
      'notRegistered',
      'The animal ear tag number you have entered is not registered'
    ]
  ])('words %s %s', (field, code, expected) => {
    // Act
    const message = getMessage(field, code)

    // Assert
    expect(message).toBe(expected)
  })

  test.each([
    ['earTagNumber', 'noAnimals'],
    ['earTagNumber', 'toString'],
    ['sex', 'required']
  ])('throws for %s %s', (field, code) => {
    // Act
    const act = () => getMessage(field, code)

    // Assert
    expect(act).toThrow(`No message for ${field} ${code}`)
  })
})
