import Boom from '@hapi/boom'

import * as submissionClient from '#server/services/be4fe/submission.js'
import {
  demandAnimals,
  demandQueuedAnimal,
  demandUnsentReport
} from './report-state.js'

vi.mock('#server/services/be4fe/submission.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getSubmission: vi.fn()
}))

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission)
}

const REPORT = {
  cph: '22/001/0001',
  direction: 'off',
  submissionId: '7ZK-M3Q-A9D'
}
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D'

/**
 * @returns {object} a response toolkit whose redirects record their takeover
 */
function toolkit() {
  const redirected = { takeover: vi.fn().mockReturnValue('taken over') }
  return {
    continue: Symbol('continue'),
    redirect: vi.fn().mockReturnValue(redirected),
    redirected
  }
}

describe('report-state', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('demandUnsentReport', () => {
    test('gives an unsent report', async () => {
      // Arrange
      const h = toolkit()
      const report = { ...REPORT, status: 'DRAFT', animals: [] }
      mocks.getSubmission.mockResolvedValueOnce(report)

      // Act
      const result = await demandUnsentReport({ params: REPORT }, h)

      // Assert
      expect(mocks.getSubmission).toHaveBeenCalledWith(REPORT)
      expect(result).toBe(report)
    })

    test('redirects a sent report to its confirmation', async () => {
      // Arrange
      const h = toolkit()
      mocks.getSubmission.mockResolvedValueOnce({
        ...REPORT,
        status: 'SUBMITTED',
        animals: []
      })

      // Act
      const result = await demandUnsentReport({ params: REPORT }, h)

      // Assert
      expect(h.redirect).toHaveBeenCalledWith(`${REPORT_PATH}/confirmation`)
      expect(result).toBe('taken over')
    })

    test('answers 404 for an id the holding does not have', async () => {
      // Arrange
      const h = toolkit()
      mocks.getSubmission.mockRejectedValueOnce(Boom.notFound())

      // Act
      const result = demandUnsentReport({ params: REPORT }, h)

      // Assert
      await expect(result).rejects.toMatchObject({
        output: { statusCode: 404 }
      })
    })
  })

  describe('demandAnimals', () => {
    test('redirects to movement-details when the report has no animals', () => {
      // Arrange
      const h = toolkit()
      const request = { params: REPORT, pre: { report: { animals: [] } } }

      // Act
      const result = demandAnimals(request, h)

      // Assert
      expect(h.redirect).toHaveBeenCalledWith(`${REPORT_PATH}/movement-details`)
      expect(result).toBe('taken over')
    })

    test('continues when the report has animals', () => {
      // Arrange
      const h = toolkit()
      const request = {
        params: REPORT,
        pre: {
          report: { animals: [{ animalId: 'UK400000000001' }] }
        }
      }

      // Act
      const result = demandAnimals(request, h)

      // Assert
      expect(result).toBe(h.continue)
      expect(h.redirect).not.toHaveBeenCalled()
    })
  })

  describe('demandQueuedAnimal', () => {
    test.each([
      ['an animal the report does not hold', [{ animalId: 'UK200000000002' }]],
      ['a report with no animals', []],
      ['a report with no animals list', undefined]
    ])('redirects to movement-summary for %s', (_description, animals) => {
      // Arrange
      const h = toolkit()
      const request = {
        params: { ...REPORT, animalId: 'UK200000000001' },
        pre: { report: { animals } }
      }

      // Act
      const result = demandQueuedAnimal(request, h)

      // Assert
      expect(h.redirect).toHaveBeenCalledWith(`${REPORT_PATH}/movement-summary`)
      expect(result).toBe('taken over')
    })

    test.each([['UK200000000001'], ['uk200000000001']])(
      'continues when the report holds the animal %s',
      (animalId) => {
        // Arrange
        const h = toolkit()
        const request = {
          params: { ...REPORT, animalId },
          pre: { report: { animals: [{ animalId: 'UK200000000001' }] } }
        }

        // Act
        const result = demandQueuedAnimal(request, h)

        // Assert
        expect(result).toBe(h.continue)
        expect(h.redirect).not.toHaveBeenCalled()
      }
    )
  })
})
