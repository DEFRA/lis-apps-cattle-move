import {
  backLinkPath,
  CHECK_PAGE,
  isReturningToCheck,
  keepReturn,
  withReturnToCheck
} from './check-return.js'

const params = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const fromJourney = { params, query: {} }
const fromChangeLink = { params, query: { return: 'check' } }

describe('check-return', () => {
  test('the check page is check-movement-details', () => {
    // Arrange
    // Act
    // Assert
    expect(CHECK_PAGE).toBe('check-movement-details')
  })

  describe('isReturningToCheck()', () => {
    test.each([
      ['a Change link', fromChangeLink, true],
      ['the journey', fromJourney, false],
      ['a request with no query', { params }, false],
      [
        'another return value',
        { params, query: { return: 'https://x' } },
        false
      ]
    ])('it is %s: %s', (_description, request, expected) => {
      // Arrange
      // Act
      const result = isReturningToCheck(request)

      // Assert
      expect(result).toBe(expected)
    })
  })

  test('marks a path to return to the check page', () => {
    // Arrange
    const path = `${REPORT_PATH}/movement-type`

    // Act
    const result = withReturnToCheck(path)

    // Assert
    expect(result).toBe(`${REPORT_PATH}/movement-type?return=check`)
  })

  test.each([
    ['a Change link', fromChangeLink, '?return=check'],
    ['the journey', fromJourney, '']
  ])(
    'keeps the mark only when the request had it: %s',
    (_description, request, suffix) => {
      // Arrange
      const path = `${REPORT_PATH}/movement-details`

      // Act
      const result = keepReturn(request, path)

      // Assert
      expect(result).toBe(`${path}${suffix}`)
    }
  )

  test('backs to the check page after Change', () => {
    // Arrange
    // Act
    const result = backLinkPath(fromChangeLink, '/holdings/22/001/0001')

    // Assert
    expect(result).toBe(`${REPORT_PATH}/check-movement-details`)
  })

  test('backs to the previous page otherwise', () => {
    // Arrange
    // Act
    const result = backLinkPath(fromJourney, '/holdings/22/001/0001')

    // Assert
    expect(result).toBe('/holdings/22/001/0001')
  })
})
