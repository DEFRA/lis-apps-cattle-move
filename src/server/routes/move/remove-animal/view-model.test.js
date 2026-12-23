import { buildViewModel } from './view-model.js'

const MOVE_PATH = '/holdings/22/001/0001/cattle/move'

/**
 * @param {string} [direction]
 * @returns {object} a request for the removal prompt of a queued animal
 */
function request(direction = 'off') {
  return {
    params: {
      cph: '22/001/0001',
      direction,
      submissionId: '7ZK-M3Q-A9D',
      animalId: 'UK200000000001'
    }
  }
}

describe('remove animal view model', () => {
  test('the title names the animal by its spaced ear tag', () => {
    // Act
    const model = buildViewModel({ request: request() })

    // Assert
    expect(model.pageTitle).toBe('Remove UK 200000 000001 from the movement')
    expect(model.earTagNumber).toBe('UK 200000 000001')
  })

  test.each(['off', 'on'])(
    'the %s prompt asks the same question',
    (direction) => {
      // Act
      const model = buildViewModel({ request: request(direction) })

      // Assert
      expect(model.heading).toBe(
        'Are you sure you want to remove this animal from the movement?'
      )
    }
  )

  test.each(['off', 'on'])('Back and No go to the %s summary', (direction) => {
    // Act
    const model = buildViewModel({ request: request(direction) })

    // Assert
    const summary = `${MOVE_PATH}/${direction}/7ZK-M3Q-A9D/movement-summary`
    expect(model.backLinkHref).toBe(summary)
    expect(model.noHref).toBe(summary)
  })

  test('the form posts to the prompt itself', () => {
    // Act
    const model = buildViewModel({ request: request() })

    // Assert
    expect(model.formAction).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/remove`
    )
  })
})
