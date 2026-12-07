import Boom from '@hapi/boom'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as animalClient from '#server/services/temporary-be4fe/animal.js'
import * as dataClient from '#server/services/temporary-be4fe/data.js'
import * as submissionClient from '#server/services/temporary-be4fe/submission.js'

vi.mock(
  '#server/services/temporary-be4fe/submission.js',
  async (importOriginal) => ({
    ...(await importOriginal()),
    getSubmission: vi.fn(),
    submitReport: vi.fn()
  })
)

vi.mock('#server/services/temporary-be4fe/animal.js', () => ({
  getAnimals: vi.fn()
}))
vi.mock('#server/services/temporary-be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const REPORT = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const PAGE_URL = `${REPORT_PATH}/submit`
const CSRF_TOKEN = 'csrf-token'
const ANIMAL = {
  animalId: 'UK200000000001',
  earTagNumber: 'UK200000000001',
  movementDate: '26/11/2026'
}
const HOLDING_ANIMAL = {
  earTagNumber: 'UK200000000001',
  dateOfBirth: '2023-02-01',
  sex: 'Male',
  breed: 'Aberdeen Angus'
}

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  submitReport: vi.mocked(submissionClient.submitReport),
  getAnimals: vi.mocked(animalClient.getAnimals),
  getHoldingCattle: vi.mocked(dataClient.getHoldingCattle)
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
 * @param {object} [changes] - what differs from an unsent off movement of
 *   one animal
 * @returns {object} the report as the submission client gives it
 */
function report(changes = {}) {
  return {
    ...REPORT,
    status: 'DRAFT',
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

/**
 * @param {object} server
 * @param {object} [options]
 * @param {boolean} [options.withToken] - whether the post carries the token
 * @returns {Promise<object>} the response
 */
function post(server, { withToken = true } = {}) {
  return server.inject({
    method: 'POST',
    url: PAGE_URL,
    auth: spokeAuth(createUser()),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload: withToken ? `_csrf=${CSRF_TOKEN}` : ''
  })
}

describe('submit page', () => {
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

  test('GET shows the declaration and Accept and send', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { statusCode, result } = await get(server)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Now submit your movement report - /)
    expect(result).toContain(
      'By submitting this movement report you are confirming that, to the best of your knowledge, the details you are providing are correct.'
    )
    expect(result).toContain('Accept and send')
    expect(result).toContain('data-prevent-double-click="true"')
    expect(result).toContain(`href="${REPORT_PATH}/check-movement-details"`)
    expect(mocks.submitReport).not.toHaveBeenCalled()
  })

  test('GET redirects to movement-type with no type', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report({ movementType: undefined }))

    // Act
    const { statusCode, headers } = await get(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('GET redirects to movement-type with no animals', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report({ animals: [] }))

    // Act
    const { statusCode, headers } = await get(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('GET of a sent report redirects to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report({ status: 'SUBMITTED' }))

    // Act
    const { statusCode, headers } = await get(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
  })

  test('POST sends the report and redirects to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())
    mocks.getAnimals.mockResolvedValue([ANIMAL])
    mocks.getHoldingCattle.mockResolvedValue([HOLDING_ANIMAL])

    // Act
    const { statusCode, headers } = await post(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
    expect(mocks.submitReport).toHaveBeenCalledTimes(1)
    expect(mocks.submitReport).toHaveBeenCalledWith(REPORT)
  })

  test('POST does not send and redirects to movement-details?return=check&recheck=1 when an animal no longer passes', async () => {
    // Arrange: an off movement of an animal no longer on the holding
    mocks.getSubmission.mockResolvedValue(report())
    mocks.getAnimals.mockResolvedValue([ANIMAL])
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, headers } = await post(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(
      `${REPORT_PATH}/movement-details?return=check&recheck=1`
    )
    expect(mocks.getAnimals).toHaveBeenCalledWith(REPORT)
    expect(mocks.submitReport).not.toHaveBeenCalled()
  })

  test('POST of a report already sent redirects to its confirmation without sending', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report({ status: 'SUBMITTED' }))

    // Act
    const { statusCode, headers } = await post(server)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
    expect(mocks.submitReport).not.toHaveBeenCalled()
  })

  test('POST without a CSRF token is refused', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { statusCode } = await post(server, { withToken: false })

    // Assert
    expect(statusCode).toBe(statusCodes.forbidden)
    expect(mocks.submitReport).not.toHaveBeenCalled()
  })

  test('shows Cattle movements are currently unavailable. with a 503 when the report cannot be sent (client rejects with Boom.serverUnavailable) and does not redirect', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())
    mocks.getAnimals.mockResolvedValue([ANIMAL])
    mocks.getHoldingCattle.mockResolvedValue([HOLDING_ANIMAL])
    mocks.submitReport.mockRejectedValue(Boom.serverUnavailable())

    // Act
    const { statusCode, headers, result } = await post(server)

    // Assert
    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(headers.location).toBeUndefined()
    expect(result).toContain('Cattle movements are currently unavailable.')
  })

  test('answers 404 when the client does not hold the report', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode } = await get(server)

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
  })
})
