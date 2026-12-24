import { getMessage } from './messages.js'

describe('getMessage()', () => {
  test.each([
    [
      'off',
      'Select if you want to start a new off-movement report or continue your draft off-movement report'
    ],
    [
      'on',
      'Select if you want to start a new on-movement report or continue your draft on-movement report'
    ]
  ])(
    'it gives the %s-movement wording for no option chosen',
    (direction, expected) => {
      // Act
      const text = getMessage(
        { field: 'startOrContinue', code: 'required' },
        direction
      )

      // Assert
      expect(text).toBe(expected)
    }
  )

  test.each([
    ['an unknown direction', 'sideways', 'startOrContinue', 'required'],
    ['an unknown field', 'off', 'addAnother', 'required'],
    ['an unknown code', 'on', 'startOrContinue', 'unknown'],
    ['an inherited property name', 'off', 'startOrContinue', 'toString']
  ])('it throws for %s', (_description, direction, field, code) => {
    // Act
    let error
    try {
      getMessage({ field, code }, direction)
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(`No message for ${direction} ${field} ${code}`)
  })
})
