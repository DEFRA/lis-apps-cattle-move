import { animalOf, holdingOf, reportOf } from './report-key.js'

const request = {
  params: {
    cph: '22/001/0001',
    direction: 'on',
    submissionId: '7ZK-M3Q-A9D',
    animalId: 'UK220002100005'
  }
}

describe('report-key', () => {
  test('holdingOf() gives the holding and the direction in the path', () => {
    // Arrange
    // Act
    const result = holdingOf(request)

    // Assert
    expect(result).toEqual({ cph: '22/001/0001', direction: 'on' })
  })

  test('reportOf() gives the holding, the direction and the report in the path', () => {
    // Arrange
    // Act
    const result = reportOf(request)

    // Assert
    expect(result).toEqual({
      cph: '22/001/0001',
      direction: 'on',
      submissionId: '7ZK-M3Q-A9D'
    })
  })

  test('animalOf() gives the report and the animal in the path', () => {
    // Arrange
    // Act
    const result = animalOf(request)

    // Assert
    expect(result).toEqual({
      cph: '22/001/0001',
      direction: 'on',
      submissionId: '7ZK-M3Q-A9D',
      animalId: 'UK220002100005'
    })
  })

  test('animalOf() gives a lower-case animal id as it is saved', () => {
    // Arrange
    const lowerCase = {
      params: { ...request.params, animalId: 'uk220002100005' }
    }

    // Act
    const result = animalOf(lowerCase)

    // Assert
    expect(result.animalId).toBe('UK220002100005')
  })
})
