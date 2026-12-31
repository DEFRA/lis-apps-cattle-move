import { buildViewModel } from './view-model.js'

const MOVE_PATH = '/holdings/22/001/0001/cattle/move'
const ANIMALS = [
  {
    animalId: 'UK200000000001',
    earTagNumber: 'UK200000000001',
    movementDate: '26/11/2026'
  },
  {
    animalId: 'UK200000000002',
    earTagNumber: 'UK200000000002',
    movementDate: '1/11/2026'
  },
  {
    animalId: 'UK300000000001',
    earTagNumber: 'UK300000000001',
    movementDate: '2/11/2026'
  }
]
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001', sex: 'Male', breed: 'Aberdeen Angus' },
  { earTagNumber: 'UK 200000 000002', sex: 'Female' }
]

/**
 * @param {string} [direction]
 * @returns {object} a request for the summary
 */
function request(direction = 'off') {
  return {
    params: { cph: '22/001/0001', direction, submissionId: '7ZK-M3Q-A9D' }
  }
}

/**
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {object[]} [options.errors]
 * @param {string} [options.addAnother]
 * @returns {object} the view model
 */
function build({ direction, ...extra } = {}) {
  return buildViewModel({
    request: request(direction),
    animals: ANIMALS,
    holdingCattle: HOLDING_CATTLE,
    ...extra
  })
}

describe('movement summary view model', () => {
  test.each([
    ['off', 'Off-movement summary', 'Animals moving off your holding', true],
    ['on', 'On-movement summary', 'Animals moving onto your holding', false]
  ])(
    'names the %s direction in the heading, title and caption',
    (direction, heading, caption, showHerdColumns) => {
      // Act
      const model = build({ direction })

      // Assert
      expect(model.heading).toBe(heading)
      expect(model.pageTitle).toBe(heading)
      expect(model.caption).toBe(caption)
      expect(model.showHerdColumns).toBe(showHerdColumns)
    }
  )

  test('prefixes the title with Error when there are errors', () => {
    // Act
    const model = build({
      errors: [{ field: 'addAnother', code: 'required' }]
    })

    // Assert
    expect(model.pageTitle).toBe('Error: Off-movement summary')
    expect(model.heading).toBe('Off-movement summary')
  })

  test('lists each animal with its herd record, its links and its date written out', () => {
    // Act
    const model = build()

    // Assert
    expect(model.animals[0]).toEqual({
      id: 'animal-UK200000000001',
      earTagNumber: 'UK 200000 000001',
      href: `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/check-movement-details?return=summary`,
      sex: 'Male',
      breed: 'Aberdeen Angus',
      movementDate: '26 November 2026',
      removeHref: `${MOVE_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/remove`
    })
  })

  test('says Not supplied for a missing value and for an animal not on the holding', () => {
    // Act
    const [, missingBreed, notOnHolding] = build().animals

    // Assert
    expect(missingBreed).toMatchObject({ sex: 'Female', breed: 'Not supplied' })
    expect(notOnHolding).toMatchObject({
      sex: 'Not supplied',
      breed: 'Not supplied'
    })
  })

  test('opens an on-movement animal under its own direction', () => {
    // Act
    const model = build({ direction: 'on' })

    // Assert
    expect(model.animals[0].href).toBe(
      `${MOVE_PATH}/on/7ZK-M3Q-A9D/animals/UK200000000001/check-movement-details?return=summary`
    )
  })

  test('goes back to the holding overview and posts to itself', () => {
    // Act
    const model = build()

    // Assert
    expect(model.backLinkHref).toBe('/holdings/22/001/0001')
    expect(model.formAction).toBe(
      `${MOVE_PATH}/off/7ZK-M3Q-A9D/movement-summary`
    )
  })

  test('links a radio error to the radios and shows it on them', () => {
    // Act
    const model = build({
      errors: [{ field: 'addAnother', code: 'noAnimals' }],
      addAnother: 'no'
    })

    // Assert
    expect(model.errorList).toEqual([
      { text: 'Add at least one animal before continuing', href: '#addAnother' }
    ])
    expect(model.fieldErrors.addAnother).toEqual({
      text: 'Add at least one animal before continuing'
    })
    expect(model.values.addAnother).toBe('no')
  })

  test('links each animal error to that animal, not the radios', () => {
    // Act
    const model = build({
      errors: [
        {
          field: 'animals',
          code: 'notOnHolding',
          animalId: 'UK200000000001',
          earTagNumber: 'UK200000000001'
        }
      ],
      addAnother: 'no'
    })

    // Assert
    expect(model.errorList).toEqual([
      {
        text: 'UK 200000 000001 is not registered on your holding',
        href: '#animal-UK200000000001'
      }
    ])
    expect(model.fieldErrors.addAnother).toBeUndefined()
  })

  test('keeps no answer and no errors by default', () => {
    // Act
    const model = build()

    // Assert
    expect(model.values.addAnother).toBe('')
    expect(model.errorList).toEqual([])
    expect(model.fieldErrors).toEqual({})
  })

  test.each([
    [
      'addAnother',
      'required',
      'Select yes to add more animals or no to continue'
    ],
    ['addAnother', 'noAnimals', 'Add at least one animal before continuing'],
    [
      'animals',
      'notOnHolding',
      'UK 200000 000003 is not registered on your holding'
    ],
    ['animals', 'notRegistered', 'UK 200000 000003 is not registered'],
    [
      'animals',
      'alreadyOnHolding',
      'UK 200000 000003 is already registered on your holding'
    ]
  ])('words %s %s', (field, code, expected) => {
    // Arrange
    const errors = [{ field, code, earTagNumber: 'UK200000000003' }]

    // Act
    const model = build({ errors })

    // Assert
    expect(model.errorList.map(({ text }) => text)).toEqual([expected])
  })

  test('names the animal by its ear tag spaced, however it was saved', () => {
    // Arrange
    const errors = [
      {
        field: 'animals',
        code: 'notRegistered',
        earTagNumber: 'uk 400000000001'
      }
    ]

    // Act
    const model = build({ errors })

    // Assert
    expect(model.errorList[0].text).toBe('UK 400000 000001 is not registered')
  })

  test.each([
    ['addAnother', 'tooMany'],
    ['animals', 'required'],
    ['nothing', 'required']
  ])('throws for %s %s, which has no message', (field, code) => {
    // Arrange
    const errors = [{ field, code }]
    let error

    // Act
    try {
      build({ errors })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(`No copy for cattle.move.error.${field}.${code}`)
  })
})
