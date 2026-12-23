import * as submissionClient from '#server/services/be4fe/submission.js'
import { startReportController } from './controller.js'

vi.mock('#server/services/be4fe/submission.js')

const mocks = {
  startReport: vi.mocked(submissionClient.startReport)
}

describe('startReportController', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test.each(['off', 'on'])(
    'starts the %s-movement report at Movement details when it has no animals',
    async (direction) => {
      // Arrange
      const h = { redirect: vi.fn().mockReturnValue('redirected') }
      mocks.startReport.mockResolvedValueOnce({
        submissionId: '7ZK-M3Q-A9D',
        animals: []
      })

      // Act
      const result = await startReportController.handler(
        { params: { cph: '22/001/0001', direction } },
        h
      )

      // Assert
      expect(mocks.startReport).toHaveBeenCalledWith({
        cph: '22/001/0001',
        direction
      })
      expect(h.redirect).toHaveBeenCalledWith(
        `/holdings/22/001/0001/cattle/move/${direction}/7ZK-M3Q-A9D/movement-details`
      )
      expect(result).toBe('redirected')
    }
  )

  test.each(['off', 'on'])(
    'continues the unsent %s-movement report at its summary when it has animals',
    async (direction) => {
      // Arrange
      const h = { redirect: vi.fn().mockReturnValue('redirected') }
      mocks.startReport.mockResolvedValueOnce({
        submissionId: '7ZK-M3Q-A9D',
        animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
      })

      // Act
      const result = await startReportController.handler(
        { params: { cph: '22/001/0001', direction } },
        h
      )

      // Assert
      expect(h.redirect).toHaveBeenCalledWith(
        `/holdings/22/001/0001/cattle/move/${direction}/7ZK-M3Q-A9D/movement-summary`
      )
      expect(result).toBe('redirected')
    }
  )
})
