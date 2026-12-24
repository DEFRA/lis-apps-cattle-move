import * as submissionClient from '#server/services/be4fe/submission.js'
import {
  startReportController,
  startReportSubmitController
} from './controller.js'

vi.mock('#server/services/be4fe/submission.js')

const CPH = '22/001/0001'
const TEMPLATE = 'move/start/index'
const MOVE = '/holdings/22/001/0001/cattle/move'
const draft = {
  submissionId: '7ZK-M3Q-A9D',
  createdDate: '2026-11-13T10:00:00Z',
  animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
}

const mocks = {
  getDraftReport: vi.mocked(submissionClient.getDraftReport),
  startNewReport: vi.mocked(submissionClient.startNewReport)
}

/**
 * @returns {{ h: object, response: object }} a response toolkit whose view
 *   responses record the status code set on them
 */
function toolkit() {
  const response = { code: vi.fn() }
  response.code.mockReturnValue(response)
  const h = {
    view: vi.fn().mockReturnValue(response),
    redirect: vi.fn().mockReturnValue('redirected')
  }
  return { h, response }
}

/**
 * @param {string} direction
 * @param {string} startOrContinue - the option chosen
 * @returns {object} a post of the page's form
 */
function post(direction, startOrContinue) {
  return { params: { cph: CPH, direction }, payload: { startOrContinue } }
}

describe('start or continue controllers', () => {
  beforeEach(() => {
    mocks.startNewReport.mockResolvedValue({ submissionId: '8AL-N4R-B2E' })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('GET', () => {
    test.each(['off', 'on'])(
      'it shows the page for a draft %s-movement with an animal',
      async (direction) => {
        // Arrange
        const { h, response } = toolkit()
        mocks.getDraftReport.mockResolvedValueOnce(draft)

        // Act
        const result = await startReportController.handler(
          { params: { cph: CPH, direction } },
          h
        )

        // Assert
        expect(mocks.getDraftReport).toHaveBeenCalledWith({
          cph: CPH,
          direction
        })
        expect(h.view).toHaveBeenCalledWith(
          TEMPLATE,
          expect.objectContaining({
            pageTitle: `Start or continue ${direction}-movement report`,
            dateStartedHint: 'Date started: 13 Nov 2026',
            values: { startOrContinue: '' },
            errorList: []
          })
        )
        expect(result).toBe(response)
        expect(mocks.startNewReport).not.toHaveBeenCalled()
      }
    )

    test.each([
      ['replaces a draft with no animal', 'off', { ...draft, animals: [] }],
      ['replaces a draft with no animal', 'on', { ...draft, animals: [] }],
      ['starts a draft when there is none', 'off', null],
      ['starts a draft when there is none', 'on', null]
    ])(
      'it %s and redirects to Movement details (%s)',
      async (_description, direction, found) => {
        // Arrange
        const { h } = toolkit()
        mocks.getDraftReport.mockResolvedValueOnce(found)

        // Act
        const result = await startReportController.handler(
          { params: { cph: CPH, direction } },
          h
        )

        // Assert
        expect(mocks.startNewReport).toHaveBeenCalledWith({
          cph: CPH,
          direction
        })
        expect(h.redirect).toHaveBeenCalledWith(
          `${MOVE}/${direction}/8AL-N4R-B2E/movement-details`
        )
        expect(h.view).not.toHaveBeenCalled()
        expect(result).toBe('redirected')
      }
    )

    test('it rethrows a BE4FE failure', async () => {
      // Arrange
      const { h } = toolkit()
      const failure = new Error('503 - Service unavailable')
      mocks.getDraftReport.mockRejectedValueOnce(failure)

      // Act
      let error
      try {
        await startReportController.handler(
          { params: { cph: CPH, direction: 'off' } },
          h
        )
      } catch (e) {
        error = e
      }

      // Assert
      expect(error).toBe(failure)
      expect(mocks.startNewReport).not.toHaveBeenCalled()
      expect(h.redirect).not.toHaveBeenCalled()
    })
  })

  describe('POST', () => {
    test.each(['off', 'on'])(
      "it replaces that direction's draft and redirects to Movement details for Start new, without reading the draft (%s)",
      async (direction) => {
        // Arrange
        const { h } = toolkit()

        // Act
        const result = await startReportSubmitController.handler(
          post(direction, 'new'),
          h
        )

        // Assert
        expect(mocks.startNewReport).toHaveBeenCalledExactlyOnceWith({
          cph: CPH,
          direction
        })
        expect(mocks.getDraftReport).not.toHaveBeenCalled()
        expect(h.redirect).toHaveBeenCalledWith(
          `${MOVE}/${direction}/8AL-N4R-B2E/movement-details`
        )
        expect(result).toBe('redirected')
      }
    )

    test.each(['off', 'on'])(
      'it redirects to the %s-movement summary for Continue draft',
      async (direction) => {
        // Arrange
        const { h } = toolkit()
        mocks.getDraftReport.mockResolvedValueOnce(draft)

        // Act
        const result = await startReportSubmitController.handler(
          post(direction, 'continue'),
          h
        )

        // Assert
        expect(h.redirect).toHaveBeenCalledWith(
          `${MOVE}/${direction}/7ZK-M3Q-A9D/movement-summary`
        )
        expect(result).toBe('redirected')
        expect(mocks.startNewReport).not.toHaveBeenCalled()
      }
    )

    test.each([
      ['shows the page again with the error and a 400', 'nothing', 'off', ''],
      ['shows the page again with the error and a 400', 'nothing', 'on', ''],
      ['treats an unknown value as nothing chosen', 'maybe', 'off', 'maybe']
    ])(
      'it %s when %s is chosen (%s)',
      async (_description, _choice, direction, value) => {
        // Arrange
        const { h, response } = toolkit()
        mocks.getDraftReport.mockResolvedValueOnce(draft)

        // Act
        const result = await startReportSubmitController.handler(
          post(direction, value),
          h
        )

        // Assert
        expect(h.view).toHaveBeenCalledWith(
          TEMPLATE,
          expect.objectContaining({
            pageTitle: `Error: Start or continue ${direction}-movement report`,
            values: { startOrContinue: '' },
            errorList: [
              {
                text: `Select if you want to start a new ${direction}-movement report or continue your draft ${direction}-movement report`,
                href: '#startOrContinue'
              }
            ]
          })
        )
        expect(response.code).toHaveBeenCalledWith(400)
        expect(result).toBe(response)
        expect(mocks.startNewReport).not.toHaveBeenCalled()
      }
    )

    test.each([
      ['before Continue draft', 'continue', null],
      ['and nothing is chosen', '', null],
      [
        'to one with no animal before Continue draft',
        'continue',
        { ...draft, animals: [] }
      ]
    ])(
      'it starts a new report when the draft has gone %s',
      async (_description, value, found) => {
        // Arrange
        const { h } = toolkit()
        mocks.getDraftReport.mockResolvedValueOnce(found)

        // Act
        const result = await startReportSubmitController.handler(
          post('on', value),
          h
        )

        // Assert
        expect(mocks.startNewReport).toHaveBeenCalledWith({
          cph: CPH,
          direction: 'on'
        })
        expect(h.redirect).toHaveBeenCalledWith(
          `${MOVE}/on/8AL-N4R-B2E/movement-details`
        )
        expect(h.view).not.toHaveBeenCalled()
        expect(result).toBe('redirected')
      }
    )

    test.each([
      ['a conflict', '409 - Conflict'],
      ['an outage', '503 - Service unavailable']
    ])('it rethrows a BE4FE failure: %s', async (_description, message) => {
      // Arrange
      const { h } = toolkit()
      const failure = new Error(message)
      mocks.startNewReport.mockReset()
      mocks.startNewReport.mockRejectedValueOnce(failure)

      // Act
      let error
      try {
        await startReportSubmitController.handler(post('off', 'new'), h)
      } catch (e) {
        error = e
      }

      // Assert
      expect(error).toBe(failure)
      expect(h.redirect).not.toHaveBeenCalled()
    })
  })
})
