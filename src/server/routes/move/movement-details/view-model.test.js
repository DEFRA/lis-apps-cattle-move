import { buildViewModel } from './view-model.js'

const params = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001' },
  { earTagNumber: 'UK200000000002' },
  { earTagNumber: 'UK200000000003' }
]
const BLANK_ROW = { earTagNumber: '', movementDate: '' }

describe('movement details view model', () => {
  test('one row is headed Animal 1 with no Remove', () => {
    // Arrange
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.pageTitle).toBe('Movement details')
    expect(result.heading).toBe('Movement details')
    expect(result.animals).toHaveLength(1)
    expect(result.animals[0]).toMatchObject({
      number: 1,
      legend: 'Animal 1',
      canRemove: false,
      earTagNumber: { id: 'earTagNumber-1', value: '' },
      movementDate: { id: 'movementDate-1', value: '' }
    })
  })

  test('two rows are headed Animal 1 of 2 and Animal 2 of 2, each with Remove', () => {
    // Arrange
    const request = { params, query: {} }
    const rows = [
      { earTagNumber: 'UK400000000001', movementDate: '1/11/2026' },
      BLANK_ROW
    ]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows,
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.animals).toMatchObject([
      {
        number: 1,
        legend: 'Animal 1 of 2',
        canRemove: true,
        removeLabel: 'animal 1 of 2',
        earTagNumber: { id: 'earTagNumber-1', value: 'UK400000000001' },
        movementDate: { id: 'movementDate-1', value: '1/11/2026' }
      },
      {
        number: 2,
        legend: 'Animal 2 of 2',
        canRemove: true,
        removeLabel: 'animal 2 of 2'
      }
    ])
  })

  test('shows an ear tag too long to show again as blank', () => {
    // Arrange
    const request = { params, query: {} }
    const rows = [{ earTagNumber: 'U'.repeat(300), movementDate: '' }]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows,
      holdingCattle: []
    })

    // Assert
    expect(result.animals[0].earTagNumber.value).toBe('')
  })

  test("off movement suggests the holding's cattle less the tags in the other rows", () => {
    // Arrange
    const request = { params, query: {} }
    const rows = [
      { earTagNumber: 'uk 200000 000001', movementDate: '' },
      { earTagNumber: 'UK200000000002', movementDate: '' }
    ]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'off',
      rows,
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.isOnMovement).toBe(false)
    expect(result.animals[0].earTagItems).toEqual([
      'UK200000000001',
      'UK200000000003'
    ])
    expect(result.animals[1].earTagItems).toEqual([
      'UK200000000002',
      'UK200000000003'
    ])
  })

  test('off movement leaves a tag held by two rows out of both their suggestions', () => {
    // Arrange
    const request = { params, query: {} }
    const rows = [
      { earTagNumber: 'UK200000000001', movementDate: '' },
      { earTagNumber: 'uk 200000 000001', movementDate: '' },
      BLANK_ROW
    ]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'off',
      rows,
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.animals[0].earTagItems).toEqual([
      'UK200000000002',
      'UK200000000003'
    ])
    expect(result.animals[1].earTagItems).toEqual([
      'UK200000000002',
      'UK200000000003'
    ])
    expect(result.animals[2].earTagItems).toEqual([
      'UK200000000002',
      'UK200000000003'
    ])
  })

  test('on movement has no suggestions', () => {
    // Arrange
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.isOnMovement).toBe(true)
    expect(result.animals[0].earTagItems).toEqual([])
  })

  test('backs to movement-type', () => {
    // Arrange
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: []
    })

    // Assert
    expect(result.backLinkHref).toBe(`${REPORT_PATH}/movement-type`)
    expect(result.formAction).toBe(`${REPORT_PATH}/movement-details`)
  })

  test('backs to the check page after Change', () => {
    // Arrange
    const request = { params, query: { return: 'check' } }

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: []
    })

    // Assert
    expect(result.backLinkHref).toBe(`${REPORT_PATH}/check-movement-details`)
    expect(result.formAction).toBe(
      `${REPORT_PATH}/movement-details?return=check`
    )
  })

  test('gives each animal an id, Add another the next animal and Remove the animal before', () => {
    // Arrange
    const request = { params, query: { return: 'check' } }
    const rows = [BLANK_ROW, BLANK_ROW, BLANK_ROW]
    const pageUrl = `${REPORT_PATH}/movement-details?return=check`

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows,
      holdingCattle: []
    })

    // Assert
    expect(result.addAction).toBe(`${pageUrl}#animal-4`)
    expect(result.animals).toMatchObject([
      { id: 'animal-1', removeAction: `${pageUrl}#animal-1` },
      { id: 'animal-2', removeAction: `${pageUrl}#animal-1` },
      { id: 'animal-3', removeAction: `${pageUrl}#animal-2` }
    ])
  })

  test('titles Error: Movement details with errors', () => {
    // Arrange
    const request = { params, query: {} }
    const errors = [{ row: 1, field: 'earTagNumber', code: 'noAnimals' }]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: [],
      errors
    })

    // Assert
    expect(result.pageTitle).toBe('Error: Movement details')
    expect(result.heading).toBe('Movement details')
  })

  test('links each error to its field', () => {
    // Arrange
    const request = { params, query: {} }
    const rows = [
      { earTagNumber: '', movementDate: '1/11/2026' },
      { earTagNumber: 'UK400000000001', movementDate: '' }
    ]
    const errors = [
      { row: 1, field: 'earTagNumber', code: 'required' },
      { row: 2, field: 'movementDate', code: 'required' }
    ]

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows,
      holdingCattle: [],
      errors
    })

    // Assert
    expect(result.errorList).toEqual([
      {
        text: 'Enter the ear tag number for animal 1',
        href: '#earTagNumber-1'
      },
      {
        text: 'Enter the movement date for animal 2',
        href: '#movementDate-2'
      }
    ])
    expect(result.animals[0].earTagNumber.errorMessage).toEqual({
      text: 'Enter the ear tag number for animal 1'
    })
    expect(result.animals[0].movementDate.errorMessage).toBeUndefined()
    expect(result.animals[1].earTagNumber.errorMessage).toBeUndefined()
    expect(result.animals[1].movementDate.errorMessage).toEqual({
      text: 'Enter the movement date for animal 2'
    })
  })

  test.each([
    ['off', [], true],
    ['off', HOLDING_CATTLE, false],
    ['on', [], false]
  ])(
    'shows the no-cattle inset only for an off movement on a holding with no cattle (%s, %j)',
    (movementType, holdingCattle, expected) => {
      // Arrange
      const request = { params, query: {} }

      // Act
      const result = buildViewModel({
        request,
        movementType,
        rows: [BLANK_ROW],
        holdingCattle
      })

      // Assert
      expect(result.showNoCattle).toBe(expected)
    }
  )

  test('allows a date up to today in UK time', () => {
    // Arrange
    vi.useFakeTimers({
      now: new Date('2026-06-30T23:30:00Z'),
      toFake: ['Date']
    })
    const request = { params, query: {} }

    // Act
    const result = buildViewModel({
      request,
      movementType: 'on',
      rows: [BLANK_ROW],
      holdingCattle: []
    })
    vi.useRealTimers()

    // Assert
    expect(result.maxDate).toBe('1/7/2026')
  })
})
