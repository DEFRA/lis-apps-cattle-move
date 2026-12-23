import { buildViewModel } from './view-model.js'

const MOVE_PATH = '/holdings/22/001/0001/cattle/move'
const ANIMAL = {
  animalId: 'UK200000000001',
  earTagNumber: 'UK200000000001',
  movementDate: '26/11/2026'
}
const HOLDING_CATTLE = [
  {
    earTagNumber: 'UK200000000001',
    dateOfBirth: '2023-02-01',
    sex: 'Male',
    breed: 'Aberdeen Angus'
  }
]

/**
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {string} [options.returnTo] - the return word in the query
 * @returns {object} a request for the animal's check page
 */
function request({ direction = 'off', returnTo } = {}) {
  return {
    params: {
      cph: '22/001/0001',
      direction,
      submissionId: '7ZK-M3Q-A9D',
      animalId: 'UK200000000001'
    },
    query: returnTo ? { return: returnTo } : {}
  }
}

/**
 * @param {object} [options] - for request()
 * @param {object} [extra] - what else to pass buildViewModel()
 * @returns {object} the view model
 */
function build(options, extra = {}) {
  return buildViewModel({
    request: request(options),
    animal: ANIMAL,
    holdingCattle: HOLDING_CATTLE,
    ...extra
  })
}

/**
 * @param {object} model
 * @returns {string[][]} each row's key and value
 */
function rowTexts(model) {
  return model.rows.map((row) => [row.key.text, row.value.text])
}

describe('check movement details view model', () => {
  test.each([
    ['off', 'Check off-movement details', 'Off-movement date'],
    ['on', 'Check on-movement details', 'On-movement date']
  ])(
    'names the %s direction in the title and the date key',
    (direction, title, dateKey) => {
      // Act
      const model = build({ direction }, { holdingCattle: [] })

      // Assert
      expect(model.pageTitle).toBe(title)
      expect(model.heading).toBe('Check details')
      expect(model.rows[0].key.text).toBe(dateKey)
    }
  )

  test('plays an off movement animal on the holding back with its herd record, date first', () => {
    // Act
    const model = build()

    // Assert
    expect(rowTexts(model)).toEqual([
      ['Off-movement date', '26 November 2026'],
      ['Ear tag number', 'UK 200000 000001'],
      ['Date of birth', '1 February 2023'],
      ['Sex', 'Male'],
      ['Breed', 'Aberdeen Angus']
    ])
    expect(model.rows.slice(2).every((row) => !row.actions)).toBe(true)
  })

  test('leaves an unknown date of birth blank', () => {
    // Act
    const model = build(
      {},
      { holdingCattle: [{ earTagNumber: 'UK200000000001' }] }
    )

    // Assert
    expect(rowTexts(model).slice(2)).toEqual([
      ['Date of birth', ''],
      ['Sex', ''],
      ['Breed', '']
    ])
  })

  test('plays an off movement animal not on the holding back with its date and ear tag only', () => {
    // Act
    const model = build({}, { holdingCattle: [] })

    // Assert
    expect(rowTexts(model)).toEqual([
      ['Off-movement date', '26 November 2026'],
      ['Ear tag number', 'UK 200000 000001']
    ])
  })

  test('plays an on movement animal back with its date and ear tag only', () => {
    // Act
    const model = build({ direction: 'on' })

    // Assert
    expect(rowTexts(model)).toEqual([
      ['On-movement date', '26 November 2026'],
      ['Ear tag number', 'UK 200000 000001']
    ])
  })

  test.each([
    ['off', 'off-movement date'],
    ['on', 'on-movement date']
  ])(
    'links Change on a %s movement to each field of Movement details',
    (direction, dateHiddenText) => {
      // Act
      const model = build({ direction })

      // Assert
      const animalPath = `${MOVE_PATH}/${direction}/7ZK-M3Q-A9D/animals/UK200000000001/movement-details`
      expect(model.rows[0].actions.items).toEqual([
        {
          href: `${animalPath}?return=check#movementDate`,
          text: 'Change',
          visuallyHiddenText: dateHiddenText
        }
      ])
      expect(model.rows[1].actions.items).toEqual([
        {
          href: `${animalPath}?return=check#earTagNumber`,
          text: 'Change',
          visuallyHiddenText: 'ear tag number'
        }
      ])
    }
  )

  test('keeps the way back to the summary on Change when opened from it', () => {
    // Act
    const model = build({ returnTo: 'summary' })

    // Assert
    expect(model.rows[0].actions.items[0].href).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/movement-details?return=summary-check#movementDate`
    )
    expect(model.rows[1].actions.items[0].href).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/movement-details?return=summary-check#earTagNumber`
    )
  })

  test('goes back to Movement details and posts to itself', () => {
    // Act
    const model = build()

    // Assert
    expect(model.backLinkHref).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/movement-details`
    )
    expect(model.formAction).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/check-movement-details`
    )
  })

  test('goes back to the summary, and posts keeping the way there, when opened from it', () => {
    // Act
    const model = build({ returnTo: 'summary' })

    // Assert
    expect(model.backLinkHref).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/movement-summary`
    )
    expect(model.formAction).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/check-movement-details?return=summary`
    )
  })
})
