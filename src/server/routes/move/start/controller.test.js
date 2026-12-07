import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import { startReportController } from './controller.js'

vi.mock('#server/services/temporary-be4fe/submission.js')

const mocks = {
  startReport: vi.mocked(submissionClient.startReport)
}

describe('startReportController', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test("redirects to the unsent report's movement-type page", async () => {
    // Arrange
    const h = { redirect: vi.fn().mockReturnValue('redirected') }
    mocks.startReport.mockResolvedValueOnce({ submissionId: '7ZK-M3Q-A9D' })

    // Act
    const result = await startReportController.handler(
      { params: { cph: '22/001/0001' } },
      h
    )

    // Assert
    expect(mocks.startReport).toHaveBeenCalledWith({ cph: '22/001/0001' })
    expect(h.redirect).toHaveBeenCalledWith(
      '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D/movement-type'
    )
    expect(result).toBe('redirected')
  })
})
