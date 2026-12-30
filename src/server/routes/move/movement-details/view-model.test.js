import { buildViewModel } from './view-model.js'

const REPORT_PATH = '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D'
const BLANK = { earTagNumber: '', movementDate: '' }
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001' },
  { earTagNumber: 'UK200000000002' },
  { earTagNumber: 'UK200000000003' }
]

/**
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {string} [options.animalId] - the animal of the page, if any
 * @param {string[]} [options.queued] - the ids of the report's animals
 * @param {string} [options.returnTo] - the return word in the query
 * @returns {object} a request for Movement details
 */
function request({ direction = 'off', animalId, queued = [], returnTo } = {}) {
  return {
    params: {
      cph: '22/001/0001',
      direction,
      submissionId: '7ZK-M3Q-A9D',
      animalId
    },
    query: returnTo ? { return: returnTo } : {},
    pre: { report: { animals: queued.map((id) => ({ animalId: id })) } }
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
    values: BLANK,
    holdingCattle: HOLDING_CATTLE,
    ...extra
  })
}

describe('movement details view model', () => {
  test.each([
    ['off', 'Off-movement details', 'Off-movement date'],
    ['on', 'On-movement details', 'On-movement date']
  ])(
    'names the %s direction in the title and the date label',
    (direction, title, label) => {
      // Act
      const model = build({ direction })

      // Assert
      expect(model.pageTitle).toBe(title)
      expect(model.heading).toBe('Movement details')
      expect(model.dateLabel).toBe(label)
    }
  )

  test('prefixes the title with Error and links each error to its field, date first', () => {
    // Act
    const model = build(
      {},
      {
        errors: [
          { field: 'movementDate', code: 'required' },
          { field: 'earTagNumber', code: 'required' }
        ]
      }
    )

    // Assert
    expect(model.pageTitle).toBe('Error: Off-movement details')
    expect(model.errorList).toEqual([
      { text: 'Enter the movement date', href: '#movementDate' },
      { text: 'Enter the ear tag number', href: '#earTagNumber' }
    ])
    expect(model.fields.movementDate.errorMessage).toEqual({
      text: 'Enter the movement date'
    })
    expect(model.fields.earTagNumber.errorMessage).toEqual({
      text: 'Enter the ear tag number'
    })
  })

  test.each([
    ['a new animal of an empty movement', {}, '/holdings/22/001/0001'],
    [
      'a new animal with another queued',
      { queued: ['UK200000000001'] },
      `${REPORT_PATH}/movement-summary`
    ],
    [
      'the only animal, being changed',
      { animalId: 'UK200000000001', queued: ['UK200000000001'] },
      '/holdings/22/001/0001'
    ],
    [
      'a Change link from the check page',
      {
        animalId: 'UK200000000001',
        queued: ['UK200000000001'],
        returnTo: 'check'
      },
      `${REPORT_PATH}/animals/UK200000000001/check-movement-details`
    ],
    [
      'a Change link from the check page reached from the summary',
      {
        animalId: 'UK200000000001',
        queued: ['UK200000000001'],
        returnTo: 'summary-check'
      },
      `${REPORT_PATH}/animals/UK200000000001/check-movement-details?return=summary`
    ]
  ])('Back for %s', (_description, options, expected) => {
    // Act
    const model = build(options)

    // Assert
    expect(model.backLinkHref).toBe(expected)
  })

  test.each([
    [{}, `${REPORT_PATH}/movement-details`],
    [
      { animalId: 'UK200000000001', returnTo: 'summary-check' },
      `${REPORT_PATH}/animals/UK200000000001/movement-details?return=summary-check`
    ]
  ])(
    'posts to its own address, keeping the return word',
    (options, expected) => {
      // Act
      const model = build(options)

      // Assert
      expect(model.formAction).toBe(expected)
    }
  )

  test('suggests the holding cattle less those queued, keeping the animal being changed', () => {
    // Act
    const model = build({
      animalId: 'UK200000000002',
      queued: ['UK200000000001', 'UK200000000002']
    })

    // Assert
    expect(model.earTagItems).toEqual(['UK200000000002', 'UK200000000003'])
  })

  test('suggests nothing for an on movement', () => {
    // Act
    const model = build({ direction: 'on' })

    // Assert
    expect(model.earTagItems).toEqual([])
    expect(model.isOnMovement).toBe(true)
  })

  test.each([
    ['off', [], true],
    ['off', HOLDING_CATTLE, false],
    ['on', [], false]
  ])(
    'for %s with %j cattle shows the no-cattle inset: %s',
    (direction, holdingCattle, expected) => {
      // Act
      const model = build({ direction }, { holdingCattle })

      // Assert
      expect(model.showNoCattle).toBe(expected)
    }
  )

  test('echoes the values, but blank for one over 256 characters', () => {
    // Act
    const model = build(
      {},
      { values: { earTagNumber: 'x'.repeat(257), movementDate: '1/11/2026' } }
    )

    // Assert
    expect(model.fields.earTagNumber.value).toBe('')
    expect(model.fields.movementDate.value).toBe('1/11/2026')
  })

  test.each([
    ['movementDate', 'required', 'Enter the movement date'],
    [
      'movementDate',
      'invalid',
      'Movement date must be a real date, for example 27/3/2026'
    ],
    ['movementDate', 'future', 'Movement date must be today or in the past'],
    [
      'movementDate',
      'tooEarly',
      'Movement date must be on or after 1 January 2025'
    ],
    ['earTagNumber', 'required', 'Enter the ear tag number'],
    [
      'earTagNumber',
      'tooLong',
      'Ear tag number must be 15 characters or fewer'
    ],
    [
      'earTagNumber',
      'duplicate',
      'This ear tag number has already been added to this movement'
    ],
    [
      'earTagNumber',
      'notOnHolding',
      'The animal ear tag number you have entered is not registered on your holding'
    ],
    [
      'earTagNumber',
      'alreadyOnHolding',
      'The animal ear tag number you have entered is already registered on your holding'
    ],
    [
      'earTagNumber',
      'notRegistered',
      'The animal ear tag number you have entered is not registered'
    ]
  ])('words %s %s', (field, code, expected) => {
    // Arrange
    const errors = [{ field, code }]

    // Act
    const model = build({}, { errors })

    // Assert
    expect(model.errorList.map(({ text }) => text)).toEqual([expected])
    expect(model.fields[field].errorMessage).toEqual({ text: expected })
  })

  test.each([
    ['earTagNumber', 'noAnimals'],
    ['earTagNumber', 'toString'],
    ['sex', 'required']
  ])('throws for %s %s, which has no message', (field, code) => {
    // Arrange
    const errors = [{ field, code }]
    let error

    // Act
    try {
      build({}, { errors })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(`No copy for cattle.move.error.${field}.${code}`)
  })
})
