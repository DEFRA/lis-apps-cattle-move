import {
  canLookUp,
  earTagProblem,
  staleAnimals,
  validateMovementDetails
} from './movement-details.js'
import { OFF_MOVEMENT, ON_MOVEMENT } from './direction.js'

const NOW = new Date('2026-11-05T10:00:00Z')
const TODAY = '5/11/2026'

const ON_HOLDING = 'UK 123456 700001'
const ELSEWHERE = 'UK 987654 300002'
const NOWHERE = 'UK12345'

const holdingCattle = [{ earTagNumber: ON_HOLDING }]
const registeredEarTags = ['UK123456700001', 'UK987654300002']

const off = {
  direction: OFF_MOVEMENT,
  holdingCattle,
  registeredEarTags,
  queuedEarTags: []
}
const on = { ...off, direction: ON_MOVEMENT }

describe('movement-details', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('validateMovementDetails', () => {
    test.each([
      ['a blank date', '', 'required'],
      ['a date that is not one', 'abc', 'invalid'],
      ['tomorrow', '6/11/2026', 'future'],
      ['a date before 2025', '31/12/2024', 'tooEarly']
    ])('refuses %s', (_description, movementDate, code) => {
      // Act
      const errors = validateMovementDetails(
        { earTagNumber: ON_HOLDING, movementDate },
        off
      )

      // Assert
      expect(errors).toEqual([{ field: 'movementDate', code }])
    })

    test.each([
      ['today', TODAY],
      ['one-digit day and month', '1/1/2026'],
      ['two-digit day and month', '01/01/2026']
    ])('accepts %s', (_description, movementDate) => {
      // Act
      const errors = validateMovementDetails(
        { earTagNumber: ON_HOLDING, movementDate },
        off
      )

      // Assert
      expect(errors).toEqual([])
    })

    test.each([
      ['a blank ear tag', '', off, 'required'],
      ['an ear tag of 16 characters', 'UK12345678901234', off, 'tooLong'],
      [
        'an off movement animal not on the holding',
        ELSEWHERE,
        off,
        'notOnHolding'
      ],
      [
        'an on movement animal already on the holding',
        ON_HOLDING,
        on,
        'alreadyOnHolding'
      ],
      ['an on movement animal not registered', NOWHERE, on, 'notRegistered']
    ])('refuses %s', (_description, earTagNumber, context, code) => {
      // Act
      const errors = validateMovementDetails(
        { earTagNumber, movementDate: TODAY },
        context
      )

      // Assert
      expect(errors).toEqual([{ field: 'earTagNumber', code }])
    })

    test.each([
      ['off', ON_HOLDING, off],
      ['on', ELSEWHERE, on]
    ])(
      'accepts a valid %s movement animal',
      (_direction, earTagNumber, context) => {
        // Act
        const errors = validateMovementDetails(
          { earTagNumber, movementDate: TODAY },
          context
        )

        // Assert
        expect(errors).toEqual([])
      }
    )

    test.each(['UK123456700001', 'uk 1234 5670 0001'])(
      'refuses an ear tag already queued in the movement, typed %s',
      (earTagNumber) => {
        // Act
        const errors = validateMovementDetails(
          { earTagNumber, movementDate: TODAY },
          { ...off, queuedEarTags: ['UK123456700001'] }
        )

        // Assert
        expect(errors).toEqual([{ field: 'earTagNumber', code: 'duplicate' }])
      }
    )

    test('gives the date first and one error per field', () => {
      // Act
      const errors = validateMovementDetails(
        { earTagNumber: '', movementDate: '' },
        off
      )

      // Assert
      expect(errors).toEqual([
        { field: 'movementDate', code: 'required' },
        { field: 'earTagNumber', code: 'required' }
      ])
    })
  })

  describe('earTagProblem', () => {
    test('ignores case and spaces', () => {
      // Act
      const offProblem = earTagProblem('uk1234 5670 0001', off)
      const onProblem = earTagProblem('uk9876 5430 0002', on)

      // Assert
      expect(offProblem).toBeUndefined()
      expect(onProblem).toBeUndefined()
    })
  })

  describe('canLookUp', () => {
    test.each([
      ['', false],
      ['UK12345678901234', false],
      [ON_HOLDING, true]
    ])('for %j is %s', (earTagNumber, expected) => {
      // Act
      const result = canLookUp(earTagNumber)

      // Assert
      expect(result).toBe(expected)
    })
  })

  describe('staleAnimals', () => {
    test('gives only the animals refused now, with their code, in list order', () => {
      // Arrange
      const animals = [
        { animalId: 'UK987654300002', earTagNumber: 'UK987654300002' },
        { animalId: 'UK123456700001', earTagNumber: 'UK123456700001' },
        { animalId: 'UK12345', earTagNumber: 'UK12345' }
      ]

      // Act
      const result = staleAnimals(animals, off)

      // Assert
      expect(result).toEqual([
        {
          animalId: 'UK987654300002',
          earTagNumber: 'UK987654300002',
          code: 'notOnHolding'
        },
        { animalId: 'UK12345', earTagNumber: 'UK12345', code: 'notOnHolding' }
      ])
    })
  })
})
