import Boom from '@hapi/boom'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as submissionClient from '#server/services/temporary-be4fe/submission.js'

vi.mock(
  '#server/services/temporary-be4fe/submission.js',
  async (importOriginal) => ({
    ...(await importOriginal()),
    getSubmission: vi.fn()
  })
)

const REPORT = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const PAGE_URL = `${REPORT_PATH}/confirmation`

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission)
}

/**
 * @returns {object} a keeper with cattle-move write on every holding
 */
function createUser() {
  return {
    sub: 'test-user',
    email: 'test.user@example.com',
    firstName: 'Test',
    lastName: 'User',
    statements: [
      {
        role: 'lis-role-cattle-move',
        cphs: '*',
        permissions: ['lis-perm-cattle-move-read', 'lis-perm-cattle-move-write']
      }
    ],
    serviceId: 'test-service'
  }
}

/**
 * @param {object} [changes] - what differs from a sent off movement of one
 *   animal
 * @returns {object} the report as the submission client gives it
 */
function report(changes = {}) {
  return {
    ...REPORT,
    status: 'SUBMITTED',
    movementType: 'off',
    animals: [{ animalId: 'UK200000000001' }],
    ...changes
  }
}

/**
 * @param {object} server
 * @returns {Promise<object>} the response
 */
function get(server) {
  return server.inject({
    method: 'GET',
    url: PAGE_URL,
    auth: spokeAuth(createUser())
  })
}

describe('confirmation page', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('shows the confirmation of a sent report with no Back link', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { statusCode, result } = await get(server)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getSubmission).toHaveBeenCalledWith(REPORT)
    expect(result).toMatch(/<title>\s*1 movement reported - /)
    expect(result).toContain('govuk-panel')
    expect(result).toContain(
      'We have received your movement report. You will also receive a confirmation email.'
    )
    expect(result).toContain('What happens next')
    expect(result).toContain(
      'Records for all animals reported in the movement will be updated in the next 48 hours.'
    )
    expect(result).toContain(
      'You will receive an email once your report has been reviewed if it is successful or we require further information.'
    )
    expect(result).toMatch(
      /<a href="\/holdings\/22\/001\/0001"[^>]*class="govuk-button"[^>]*>\s*Return to the homepage/
    )
    expect(result).not.toContain('govuk-back-link')
  })

  test('redirects a report not yet sent to "Select movement type"', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report({ status: 'DRAFT' }))

    // Act
    const { statusCode, headers } = await get(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('answers 404 for an id the holding does not have', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode, result } = await get(server)

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(result).toContain('Page not found')
  })

  test('answers 404 to the back-office hub', async () => {
    // Act
    const { statusCode } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: {
        ...spokeAuth(createUser()),
        credentials: { user: createUser(), caller: 'lis-hubs-back-office' }
      }
    })

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(mocks.getSubmission).not.toHaveBeenCalled()
  })

  test('a failing client shows Cattle movements are currently unavailable. with a 503', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.serverUnavailable())

    // Act
    const { statusCode, result } = await get(server)

    // Assert
    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(result).toContain('Cattle movements are currently unavailable.')
  })
})
