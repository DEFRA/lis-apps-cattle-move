import {
  changePath,
  checkPagePath,
  isReturningToCheck,
  keepReturn,
  returnOf
} from './check-return.js'

const params = {
  cph: '22/001/0001',
  direction: 'off',
  submissionId: '7ZK-M3Q-A9D',
  animalId: 'UK220002100005'
}
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D'
const ANIMAL_PATH = `${REPORT_PATH}/animals/UK220002100005`

/**
 * @param {string} [word]
 * @returns {object} a request for an animal page, returning as the word says
 */
function requestReturning(word) {
  return { params, query: word === undefined ? {} : { return: word } }
}

describe('check-return', () => {
  describe('returnOf()', () => {
    test.each(['check', 'summary', 'summary-check'])(
      'gives the word %s',
      (word) => {
        // Arrange
        const request = requestReturning(word)

        // Act
        const result = returnOf(request)

        // Assert
        expect(result).toBe(word)
      }
    )

    test.each([
      ['an unknown word', requestReturning('https://x')],
      ['no word', requestReturning()],
      ['no query', { params }]
    ])('ignores %s', (_description, request) => {
      // Arrange
      // Act
      const result = returnOf(request)

      // Assert
      expect(result).toBeUndefined()
    })
  })

  test.each([
    ['check', '?return=check'],
    ['summary', '?return=summary'],
    ['summary-check', '?return=summary-check'],
    ['elsewhere', ''],
    [undefined, '']
  ])('keepReturn() keeps the word %s', (word, suffix) => {
    // Arrange
    const path = `${ANIMAL_PATH}/movement-details`

    // Act
    const result = keepReturn(requestReturning(word), path)

    // Assert
    expect(result).toBe(`${path}${suffix}`)
  })

  test.each([
    ['summary', '?return=summary'],
    ['summary-check', '?return=summary'],
    ['check', ''],
    [undefined, '']
  ])(
    'checkPagePath() for the word %s gives the check page%s',
    (word, suffix) => {
      // Arrange
      const request = requestReturning(word)

      // Act
      const result = checkPagePath(request)

      // Assert
      expect(result).toBe(`${ANIMAL_PATH}/check-movement-details${suffix}`)
    }
  )

  test('checkPagePath() gives the check page of another animal when given one', () => {
    // Arrange
    const request = requestReturning()

    // Act
    const result = checkPagePath(request, 'UK220002100006')

    // Assert
    expect(result).toBe(
      `${REPORT_PATH}/animals/UK220002100006/check-movement-details`
    )
  })

  test('changePath() returns to the check page', () => {
    // Arrange
    const request = requestReturning()

    // Act
    const result = changePath(request, 'movementDate')

    // Assert
    expect(result).toBe(
      `${ANIMAL_PATH}/movement-details?return=check#movementDate`
    )
  })

  test('changePath() from a check page reached from the summary returns there through the check page', () => {
    // Arrange
    const request = requestReturning('summary')

    // Act
    const result = changePath(request, 'earTagNumber')

    // Assert
    expect(result).toBe(
      `${ANIMAL_PATH}/movement-details?return=summary-check#earTagNumber`
    )
  })

  test.each([
    ['check', true],
    ['summary-check', true],
    ['summary', false],
    ['https://x', false],
    [undefined, false]
  ])('isReturningToCheck() for the word %s is %s', (word, expected) => {
    // Arrange
    const request = requestReturning(word)

    // Act
    const result = isReturningToCheck(request)

    // Assert
    expect(result).toBe(expected)
  })
})
