import {
  asHeldRows,
  earTagsToLookUp,
  rowsFrom,
  validateMovementDetails,
  withoutBlankRows
} from './movement-details.js'
import { OFF_MOVEMENT, ON_MOVEMENT } from './movement-type.js'

const NOW = new Date('2026-11-05T10:00:00Z')
const TODAY = '5/11/2026'

const ON_HOLDING = 'UK 123456 700001'
const ELSEWHERE = 'UK 987654 300002'

const holdingCattle = [{ earTagNumber: ON_HOLDING }]
const registeredEarTags = ['UK123456700001', 'UK987654300002']

const off = { movementType: OFF_MOVEMENT, holdingCattle, registeredEarTags }
const on = { movementType: ON_MOVEMENT, holdingCattle, registeredEarTags }

describe('movement-details', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('rowsFrom()', () => {
    test('rowsFrom pairs each ear tag with its date and pads the shorter list', () => {
      // Arrange
      const posted = {
        earTagNumber: [' UK 123456 700001 ', 'UK 987654 300002', ''],
        movementDate: [' 1/11/2026 ']
      }

      // Act
      const rows = rowsFrom(posted)

      // Assert
      expect(rows).toEqual([
        { earTagNumber: 'UK 123456 700001', movementDate: '1/11/2026' },
        { earTagNumber: 'UK 987654 300002', movementDate: '' },
        { earTagNumber: '', movementDate: '' }
      ])
    })

    test('rowsFrom takes a single posted value as one row, and none as none', () => {
      // Arrange
      // Act
      const one = rowsFrom({ earTagNumber: 'UK1', movementDate: '1/1/2026' })
      const none = rowsFrom({})

      // Assert
      expect(one).toEqual([{ earTagNumber: 'UK1', movementDate: '1/1/2026' }])
      expect(none).toEqual([])
    })
  })

  describe('withoutBlankRows()', () => {
    test('withoutBlankRows drops a row with neither field', () => {
      // Arrange
      const rows = [
        { earTagNumber: '', movementDate: '' },
        { earTagNumber: 'UK1', movementDate: '' },
        { earTagNumber: '', movementDate: '1/1/2026' },
        { earTagNumber: '', movementDate: '' }
      ]

      // Act
      const kept = withoutBlankRows(rows)

      // Assert
      expect(kept).toEqual([
        { earTagNumber: 'UK1', movementDate: '' },
        { earTagNumber: '', movementDate: '1/1/2026' }
      ])
    })
  })

  describe('asHeldRows()', () => {
    test('holds each ear tag number in capitals with no spaces, leaving the dates', () => {
      // Arrange
      const rows = [{ earTagNumber: 'uk 123456 700123', movementDate: TODAY }]

      // Act
      const held = asHeldRows(rows)

      // Assert
      expect(held).toEqual([
        { earTagNumber: 'UK123456700123', movementDate: TODAY }
      ])
    })
  })

  describe('earTagsToLookUp()', () => {
    test('gives each ear tag that is given and not too long once, without spaces', () => {
      // Arrange
      const rows = [
        { earTagNumber: 'uk 123456 700001', movementDate: '' },
        { earTagNumber: '', movementDate: TODAY },
        { earTagNumber: 'UK123456700001', movementDate: '' },
        { earTagNumber: 'UK 987654 300002', movementDate: '' }
      ]

      // Act
      const earTags = earTagsToLookUp(rows)

      // Assert
      expect(earTags).toEqual(['UK123456700001', 'UK987654300002'])
    })
  })

  describe('validateMovementDetails()', () => {
    const row = (earTagNumber, movementDate = TODAY) => ({
      earTagNumber,
      movementDate
    })

    test('no rows left gives noAnimals on animal 1 and nothing else', () => {
      // Arrange
      const rows = withoutBlankRows([row('', '')])

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'noAnimals' }
      ])
    })

    test('a date with no ear tag is required on the ear tag', () => {
      // Arrange
      const rows = [row('')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'required' }
      ])
    })

    test('an ear tag over 15 characters without spaces is tooLong and is not looked up', () => {
      // Arrange
      const tooLong = 'UK 1234567890 1234'
      const rows = [row(tooLong)]

      // Act
      const errors = validateMovementDetails(rows, on)
      const looked = earTagsToLookUp(rows)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'tooLong' }
      ])
      expect(looked).toEqual([])
    })

    test('the same ear tag in a later row, however spaced or cased, is duplicate on the later row', () => {
      // Arrange
      const rows = [row(ON_HOLDING), row('uk123456 700001')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 2, field: 'earTagNumber', code: 'duplicate' }
      ])
    })

    test('off movement: an ear tag not on the holding is notOnHolding', () => {
      // Arrange
      const rows = [row(ELSEWHERE)]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'notOnHolding' }
      ])
    })

    test('off movement: an ear tag on the holding passes, however spaced or cased', () => {
      // Arrange
      const rows = [row('uk123456700001')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([])
    })

    test('on movement: an ear tag on the holding is alreadyOnHolding', () => {
      // Arrange
      const rows = [row(ON_HOLDING)]

      // Act
      const errors = validateMovementDetails(rows, on)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'alreadyOnHolding' }
      ])
    })

    test('on movement: an ear tag that is no animal is notRegistered', () => {
      // Arrange
      const rows = [row('UK 000000 100001')]

      // Act
      const errors = validateMovementDetails(rows, on)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'notRegistered' }
      ])
    })

    test('on movement: a known animal on another holding passes', () => {
      // Arrange
      const rows = [row(ELSEWHERE)]

      // Act
      const errors = validateMovementDetails(rows, on)

      // Assert
      expect(errors).toEqual([])
    })

    test('a blank date is required', () => {
      // Arrange
      const rows = [row(ON_HOLDING, '')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'movementDate', code: 'required' }
      ])
    })

    test.each(['31/2/2026', '2026-11-01'])(
      '31/2/2026 and 2026-11-01 are invalid: %j',
      (movementDate) => {
        // Arrange
        const rows = [row(ON_HOLDING, movementDate)]

        // Act
        const errors = validateMovementDetails(rows, off)

        // Assert
        expect(errors).toEqual([
          { row: 1, field: 'movementDate', code: 'invalid' }
        ])
      }
    )

    test('1/11/26 is invalid', () => {
      // Arrange
      const rows = [row(ON_HOLDING, '1/11/26')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'movementDate', code: 'invalid' }
      ])
    })

    test('tomorrow is future', () => {
      // Arrange
      const rows = [row(ON_HOLDING, '6/11/2026')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'movementDate', code: 'future' }
      ])
    })

    test('today is accepted in UK time just after midnight BST', () => {
      // Arrange: 00:30 on 2 July in the UK is still 1 July in UTC
      vi.setSystemTime(new Date('2026-07-01T23:30:00Z'))
      const rows = [row(ON_HOLDING, '2/7/2026')]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([])
    })

    test.each(['1/3/2026', '01/03/2026'])(
      '1/3/2026 and 01/03/2026 are accepted: %j',
      (movementDate) => {
        // Arrange
        const rows = [row(ON_HOLDING, movementDate)]

        // Act
        const errors = validateMovementDetails(rows, off)

        // Assert
        expect(errors).toEqual([])
      }
    )

    test('a dead animal is not checked: an ear tag known nationally is enough on', () => {
      // Arrange: the lookup does not say whether an animal is alive
      const rows = [row(ELSEWHERE, '1/1/2025')]

      // Act
      const errors = validateMovementDetails(rows, on)

      // Assert
      expect(errors).toEqual([])
    })

    test.each([
      ['on', on, ELSEWHERE],
      ['off', off, ON_HOLDING]
    ])(
      'a date before 1 January 2025 is tooEarly for an %s movement',
      (_description, context, earTagNumber) => {
        // Arrange
        const rows = [row(earTagNumber, '31/12/2024')]

        // Act
        const errors = validateMovementDetails(rows, context)

        // Assert
        expect(errors).toEqual([
          { row: 1, field: 'movementDate', code: 'tooEarly' }
        ])
      }
    )

    test('a row with a field that is not text is required on that field', () => {
      // Arrange: a stored animal with nothing where its answers should be
      const rows = [
        { earTagNumber: undefined, movementDate: TODAY, animalId: 'a1' },
        { earTagNumber: ON_HOLDING, movementDate: null }
      ]

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'required' },
        { row: 2, field: 'movementDate', code: 'required' }
      ])
    })

    test('errors come in page order with the row numbers after blank rows are dropped', () => {
      // Arrange
      const rows = withoutBlankRows(
        rowsFrom({
          earTagNumber: ['', ELSEWHERE, '', '', ON_HOLDING, 'uk 987654 300002'],
          movementDate: ['', '', '', '1/1/2026', '6/11/2026', '31/2/2026']
        })
      )

      // Act
      const errors = validateMovementDetails(rows, off)

      // Assert
      expect(errors).toEqual([
        { row: 1, field: 'earTagNumber', code: 'notOnHolding' },
        { row: 1, field: 'movementDate', code: 'required' },
        { row: 2, field: 'earTagNumber', code: 'required' },
        { row: 3, field: 'movementDate', code: 'future' },
        { row: 4, field: 'earTagNumber', code: 'duplicate' },
        { row: 4, field: 'movementDate', code: 'invalid' }
      ])
    })
  })
})
