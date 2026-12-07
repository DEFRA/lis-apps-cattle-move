import { buildViewModel } from './view-model.js'

const request = { params: { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' } }

describe('confirmation view model', () => {
  test('one animal reads 1 movement reported', () => {
    // Act
    const result = buildViewModel({ request, animalCount: 1 })

    // Assert
    expect(result.pageTitle).toBe('1 movement reported')
    expect(result.heading).toBe('1 movement reported')
  })

  test('three animals read 3 movements reported', () => {
    // Act
    const result = buildViewModel({ request, animalCount: 3 })

    // Assert
    expect(result.pageTitle).toBe('3 movements reported')
    expect(result.heading).toBe('3 movements reported')
  })

  test('Return to the homepage goes to the holding overview', () => {
    // Act
    const result = buildViewModel({ request, animalCount: 1 })

    // Assert
    expect(result.homeHref).toBe('/holdings/22/001/0001')
  })
})
