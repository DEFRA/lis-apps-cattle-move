import { getMessage } from './messages.js'

describe('getMessage', () => {
  test.each([
    [
      'addAnother',
      'required',
      'Select yes to add more animals or no to continue'
    ],
    ['addAnother', 'noAnimals', 'Add at least one animal before continuing'],
    [
      'animals',
      'notOnHolding',
      'UK 200000 000001 is not registered on your holding'
    ],
    ['animals', 'notRegistered', 'UK 200000 000001 is not registered'],
    [
      'animals',
      'alreadyOnHolding',
      'UK 200000 000001 is already registered on your holding'
    ]
  ])('gives the %s %s message', (field, code, expected) => {
    // Act
    const message = getMessage({
      field,
      code,
      earTagNumber: 'UK200000000001'
    })

    // Assert
    expect(message).toBe(expected)
  })

  test('names the animal by its ear tag spaced, however it was saved', () => {
    // Act
    const message = getMessage({
      field: 'animals',
      code: 'notRegistered',
      earTagNumber: 'uk 400000000001'
    })

    // Assert
    expect(message).toBe('UK 400000 000001 is not registered')
  })

  test.each([
    ['addAnother', 'tooMany'],
    ['animals', 'required'],
    ['nothing', 'required']
  ])('throws for %s %s, which has no message', (field, code) => {
    // Act
    const act = () => getMessage({ field, code })

    // Assert
    expect(act).toThrow(`No message for ${field} ${code}`)
  })
})
