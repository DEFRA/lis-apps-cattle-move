import {
  holdingOverviewPath,
  MOVE_ROUTE,
  movePath,
  reportPagePath
} from './paths.js'

describe('paths', () => {
  test('MOVE_ROUTE is the holding-scoped movement route', () => {
    // Arrange
    // Act
    // Assert
    expect(MOVE_ROUTE).toBe('/holdings/{cph*3}/cattle/move')
  })

  test("movePath() gives the path that starts the holding's movement report", () => {
    // Arrange
    // Act
    const result = movePath('22/001/0001')

    // Assert
    expect(result).toBe('/holdings/22/001/0001/cattle/move')
  })

  test('reportPagePath() gives the path of a page of a movement report', () => {
    // Arrange
    // Act
    const result = reportPagePath('22/001/0001', '7ZK-M3Q-A9D', 'movement-type')

    // Assert
    expect(result).toBe(
      '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D/movement-type'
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
