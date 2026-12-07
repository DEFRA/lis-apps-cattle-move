import { buildViewModel } from './view-model.js'

const params = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const values = { movementType: '' }

describe('movement type view model', () => {
  test('titles the page Is this an on or off movement?', () => {
    // Arrange
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({ request, values })

    // Assert
    expect(result.pageTitle).toBe('Is this an on or off movement?')
    expect(result.errorList).toEqual([])
  })

  test('prefixes Error: when invalid', () => {
    // Arrange
    const request = { params, query: {} }
    const errors = [{ field: 'movementType', code: 'required' }]

    // Act
    const result = buildViewModel({ request, values, errors })

    // Assert
    expect(result.pageTitle).toBe('Error: Is this an on or off movement?')
    expect(result.errorList).toEqual([
      {
        text: 'Select if this is an on or off movement',
        href: '#movementType'
      }
    ])
    expect(result.fieldErrors).toEqual({
      movementType: { text: 'Select if this is an on or off movement' }
    })
  })

  test('backs to the holding overview', () => {
    // Arrange
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({ request, values })

    // Assert
    expect(result.backLinkHref).toBe('/holdings/22/001/0001')
    expect(result.formAction).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('backs to the check page after Change', () => {
    // Arrange
    const request = { params, query: { return: 'check' } }

    // Act
    const result = buildViewModel({ request, values })

    // Assert
    expect(result.backLinkHref).toBe(`${REPORT_PATH}/check-movement-details`)
    expect(result.formAction).toBe(`${REPORT_PATH}/movement-type?return=check`)
  })
})
