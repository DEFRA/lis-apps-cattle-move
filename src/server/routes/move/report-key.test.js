import { holdingOf, reportOf } from './report-key.js'

const request = {
  params: { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
}

describe('report-key', () => {
  test('holdingOf() gives the holding in the path', () => {
    // Arrange
    // Act
    const result = holdingOf(request)

    // Assert
    expect(result).toEqual({ cph: '22/001/0001' })
  })

  test('reportOf() gives the holding and the report in the path', () => {
    // Arrange
    // Act
    const result = reportOf(request)

    // Assert
    expect(result).toEqual({
      cph: '22/001/0001',
      submissionId: '7ZK-M3Q-A9D'
    })
  })
})
