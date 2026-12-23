import {
  ANIMAL_ROUTE,
  animalPagePath,
  holdingOverviewPath,
  MOVE_ROUTE,
  movePath,
  REPORT_ROUTE,
  reportPagePath
} from './paths.js'

describe('paths', () => {
  test('the routes are holding-scoped and under a direction', () => {
    // Arrange
    // Act
    // Assert
    expect(MOVE_ROUTE).toBe('/holdings/{cph*3}/cattle/move/{direction}')
    expect(REPORT_ROUTE).toBe(
      '/holdings/{cph*3}/cattle/move/{direction}/{submissionId}'
    )
    expect(ANIMAL_ROUTE).toBe(
      '/holdings/{cph*3}/cattle/move/{direction}/{submissionId}/animals/{animalId}'
    )
  })

  test.each(['off', 'on'])(
    "movePath() gives the path that starts the holding's %s-movement report",
    (direction) => {
      // Arrange
      // Act
      const result = movePath('22/001/0001', direction)

      // Assert
      expect(result).toBe(`/holdings/22/001/0001/cattle/move/${direction}`)
    }
  )

  test.each(['off', 'on'])(
    'reportPagePath() gives the path of a page of an %s-movement report',
    (direction) => {
      // Arrange
      const params = {
        cph: '22/001/0001',
        direction,
        submissionId: '7ZK-M3Q-A9D'
      }

      // Act
      const result = reportPagePath(params, 'movement-summary')

      // Assert
      expect(result).toBe(
        `/holdings/22/001/0001/cattle/move/${direction}/7ZK-M3Q-A9D/movement-summary`
      )
    }
  )

  test.each(['off', 'on'])(
    'animalPagePath() gives the path of a page about an animal of an %s-movement report',
    (direction) => {
      // Arrange
      const params = {
        cph: '22/001/0001',
        direction,
        submissionId: '7ZK-M3Q-A9D',
        animalId: 'UK220002100005'
      }

      // Act
      const result = animalPagePath(params, 'check-movement-details')

      // Assert
      expect(result).toBe(
        `/holdings/22/001/0001/cattle/move/${direction}/7ZK-M3Q-A9D/animals/UK220002100005/check-movement-details`
      )
    }
  )

  test('animalPagePath() encodes the animal it is given in place of the one in the params', () => {
    // Arrange
    const params = {
      cph: '22/001/0001',
      direction: 'off',
      submissionId: '7ZK-M3Q-A9D',
      animalId: 'UK220002100005'
    }

    // Act
    const result = animalPagePath(params, 'remove', 'UK 22/0')

    // Assert
    expect(result).toBe(
      '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D/animals/UK%2022%2F0/remove'
    )
  })

  test("holdingOverviewPath() gives the holding's overview in the hub", () => {
    // Arrange
    // Act
    const result = holdingOverviewPath('22/001/0001')

    // Assert
    expect(result).toBe('/holdings/22/001/0001')
  })
})
