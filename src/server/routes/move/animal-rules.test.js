import * as animalClient from '#server/services/be4fe/animal.js'
import * as dataClient from '#server/services/be4fe/data.js'
import { judgeAnimal, queuedEarTagsOf, staleAnimalsOf } from './animal-rules.js'

vi.mock('#server/services/be4fe/animal.js', () => ({
  getAnimals: vi.fn()
}))

vi.mock('#server/services/be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const CPH = '22/001/0001'
const SUBMISSION_ID = '7ZK-M3Q-A9D'
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001' },
  { earTagNumber: 'UK200000000002' }
]
const TODAY = '1/11/2026'

const mocks = {
  getHoldingCattle: vi.mocked(dataClient.getHoldingCattle),
  findRegisteredEarTags: vi.mocked(dataClient.findRegisteredEarTags),
  getAnimals: vi.mocked(animalClient.getAnimals)
}

/**
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {string} [options.animalId] - the animal of the page, if any
 * @param {string[]} [options.queued] - the ids of the report's animals
 * @returns {object} a request for Movement details
 */
function request({ direction = 'off', animalId, queued = [] } = {}) {
  return {
    params: { cph: CPH, direction, submissionId: SUBMISSION_ID, animalId },
    pre: { report: { animals: queued.map((id) => ({ animalId: id })) } }
  }
}

describe('judgeAnimal', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  test('looks up an on movement ear tag nationally', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue([])

    // Act
    const result = await judgeAnimal(request({ direction: 'on' }), {
      earTagNumber: 'uk 12345',
      movementDate: TODAY
    })

    // Assert
    expect(mocks.getHoldingCattle).toHaveBeenCalledWith({ cph: CPH })
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledWith({
      earTagNumbers: ['UK12345']
    })
    expect(result).toEqual({
      errors: [{ field: 'earTagNumber', code: 'notRegistered' }],
      holdingCattle: HOLDING_CATTLE
    })
  })

  test('does not look up an off movement ear tag', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const result = await judgeAnimal(request(), {
      earTagNumber: 'UK400000000001',
      movementDate: TODAY
    })

    // Assert
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
    expect(result.errors).toEqual([
      { field: 'earTagNumber', code: 'notOnHolding' }
    ])
  })

  test.each([
    ['blank', '', 'required'],
    ['too long', 'UK12345678901234', 'tooLong']
  ])(
    'does not look up an on movement ear tag that is %s',
    async (_description, earTagNumber, code) => {
      // Arrange
      mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

      // Act
      const result = await judgeAnimal(request({ direction: 'on' }), {
        earTagNumber,
        movementDate: TODAY
      })

      // Assert
      expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
      expect(result.errors).toEqual([{ field: 'earTagNumber', code }])
    }
  )

  test('refuses an ear tag queued as another animal of the movement', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const result = await judgeAnimal(request({ queued: ['UK200000000001'] }), {
      earTagNumber: 'uk200000 000001',
      movementDate: TODAY
    })

    // Assert
    expect(result.errors).toEqual([
      { field: 'earTagNumber', code: 'duplicate' }
    ])
  })

  test('does not count the animal being changed as its own duplicate', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const result = await judgeAnimal(
      request({
        animalId: 'UK200000000001',
        queued: ['UK200000000001', 'UK200000000002']
      }),
      { earTagNumber: 'UK200000000001', movementDate: TODAY }
    )

    // Assert
    expect(result.errors).toEqual([])
  })

  test('does not count an animal named apart from the path as its own duplicate', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const result = await judgeAnimal(
      request({ queued: ['UK200000000001', 'UK200000000002'] }),
      { earTagNumber: 'UK200000000001', movementDate: TODAY },
      'UK200000000001'
    )

    // Assert
    expect(result.errors).toEqual([])
  })

  test('lets a failed lookup through', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockRejectedValue(new Error('down'))

    // Act
    const act = judgeAnimal(request({ direction: 'on' }), {
      earTagNumber: 'UK400000000001',
      movementDate: TODAY
    })

    // Assert
    await expect(act).rejects.toThrow('down')
  })
})

describe('queuedEarTagsOf', () => {
  test('gives every queued id for a new animal', () => {
    // Act
    const result = queuedEarTagsOf(request({ queued: ['UK200000000001'] }))

    // Assert
    expect(result).toEqual(['UK200000000001'])
  })
})

describe('staleAnimalsOf', () => {
  const REPORT = { cph: CPH, direction: 'on', submissionId: SUBMISSION_ID }
  const ANIMALS = [
    { animalId: 'UK400000000001', earTagNumber: 'UK400000000001' },
    { animalId: 'UK400000000002', earTagNumber: 'UK400000000002' }
  ]

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('looks up every ear tag of an on movement in one call', async () => {
    // Arrange
    mocks.getAnimals.mockResolvedValue(ANIMALS)
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue(['UK400000000001'])

    // Act
    const result = await staleAnimalsOf({ params: REPORT })

    // Assert
    expect(mocks.getAnimals).toHaveBeenCalledWith(REPORT)
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledOnce()
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledWith({
      earTagNumbers: ['UK400000000001', 'UK400000000002']
    })
    expect(result).toEqual({
      animals: ANIMALS,
      holdingCattle: HOLDING_CATTLE,
      stale: [{ ...ANIMALS[1], code: 'notRegistered' }]
    })
  })

  test('reads the holding cattle and makes no lookup for an off movement', async () => {
    // Arrange
    mocks.getAnimals.mockResolvedValue([
      { animalId: 'UK200000000001', earTagNumber: 'UK200000000001' }
    ])
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const result = await staleAnimalsOf({
      params: { ...REPORT, direction: 'off' }
    })

    // Assert
    expect(mocks.getHoldingCattle).toHaveBeenCalledWith({ cph: CPH })
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
    expect(result.stale).toEqual([])
  })

  test('lets a failing client through', async () => {
    // Arrange
    mocks.getAnimals.mockRejectedValue(new Error('down'))
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)

    // Act
    const act = staleAnimalsOf({ params: REPORT })

    // Assert
    await expect(act).rejects.toThrow('down')
  })
})
