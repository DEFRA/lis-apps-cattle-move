import * as dataClient from '#server/services/temporary-be4fe/data.js'
import { judgeRows } from './animal-rules.js'

vi.mock('#server/services/temporary-be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const CPH = '22/001/0001'
const HOLDING_CATTLE = [{ earTagNumber: 'UK200000000001' }]

const mocks = {
  getHoldingCattle: vi.mocked(dataClient.getHoldingCattle),
  findRegisteredEarTags: vi.mocked(dataClient.findRegisteredEarTags)
}

describe('judgeRows', () => {
  afterEach(() => {
    vi.resetAllMocks()
  })

  test('looks up on movement ear tags in one call', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue(['UK400000000001'])
    const rows = [
      { earTagNumber: 'uk 400000 000001', movementDate: '1/11/2026' },
      { earTagNumber: 'UK12345', movementDate: '1/11/2026' }
    ]

    // Act
    const result = await judgeRows({ cph: CPH, movementType: 'on', rows })

    // Assert
    expect(mocks.getHoldingCattle).toHaveBeenCalledWith({ cph: CPH })
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledOnce()
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledWith({
      earTagNumbers: ['UK400000000001', 'UK12345']
    })
    expect(result).toEqual({
      errors: [{ row: 2, field: 'earTagNumber', code: 'notRegistered' }],
      holdingCattle: HOLDING_CATTLE
    })
  })

  test('does not look up for an off movement', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    const rows = [{ earTagNumber: 'UK200000000002', movementDate: '1/11/2026' }]

    // Act
    const result = await judgeRows({ cph: CPH, movementType: 'off', rows })

    // Assert
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
    expect(result.errors).toEqual([
      { row: 1, field: 'earTagNumber', code: 'notOnHolding' }
    ])
  })

  test('does not look up an on movement with no ear tag to look up', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    const rows = [{ earTagNumber: '', movementDate: '1/11/2026' }]

    // Act
    const result = await judgeRows({ cph: CPH, movementType: 'on', rows })

    // Assert
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
    expect(result.errors).toEqual([
      { row: 1, field: 'earTagNumber', code: 'required' }
    ])
  })

  test('lets a failed lookup through', async () => {
    // Arrange
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockRejectedValue(new Error('down'))
    const rows = [{ earTagNumber: 'UK400000000001', movementDate: '1/11/2026' }]

    // Act
    const act = judgeRows({ cph: CPH, movementType: 'on', rows })

    // Assert
    await expect(act).rejects.toThrow('down')
  })
})
