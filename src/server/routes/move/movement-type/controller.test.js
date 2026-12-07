import Boom from '@hapi/boom'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as submissionClient from '#server/services/temporary-be4fe/submission.js'

vi.mock(
  '#server/services/temporary-be4fe/submission.js',
  async (importOriginal) => ({
    ...(await importOriginal()),
    getSubmission: vi.fn(),
    saveMovementType: vi.fn()
  })
)

const REPORT = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const PAGE_URL = `${REPORT_PATH}/movement-type`
const CSRF_TOKEN = 'csrf-token'
const MESSAGE = 'Select if this is an on or off movement'

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  saveMovementType: vi.mocked(submissionClient.saveMovementType)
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
 * @param {string} [movementType] - the type saved in the report
 * @returns {object} an unsent report
 */
function unsentReport(movementType) {
  return { ...REPORT, status: 'DRAFT', movementType, animals: [] }
}

/**
 * @param {object} server
 * @param {string} url
 * @param {string} fields - the form's fields as posted, beside its token
 * @returns {Promise<object>} the response
 */
function post(server, url, fields) {
  const payload = [`_csrf=${CSRF_TOKEN}`, fields].filter(Boolean).join('&')

  return server.inject({
    method: 'POST',
    url,
    auth: spokeAuth(createUser()),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload
  })
}

/**
 * @param {string} html
 * @param {string} value
 * @returns {boolean} whether the radio with that value is checked
 */
function isChecked(html, value) {
  return new RegExp(`<input[^>]*value="${value}"[^>]*checked`).test(html)
}

describe('movement type page', () => {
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

  test('GET shows both options unchosen', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, result } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toContain('Select movement type')
    expect(result).toMatch(/<title>\s*Is this an on or off movement\? - /)
    expect(result).toContain('Animals moving onto your holding')
    expect(result).toContain('Animals moving off your holding')
    expect(result).toContain('href="/holdings/22/001/0001"')
    expect(isChecked(result, 'on')).toBe(false)
    expect(isChecked(result, 'off')).toBe(false)
  })

  test('GET shows the saved type chosen', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { result } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(isChecked(result, 'off')).toBe(true)
    expect(isChecked(result, 'on')).toBe(false)
  })

  test('POST with nothing chosen answers 400 with Select if this is an on or off movement in the summary and on the field', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, result } = await post(server, PAGE_URL, '')

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toMatch(
      /<title>\s*Error: Is this an on or off movement\? - /
    )
    expect(result).toContain('There is a problem')
    expect(result).toContain(`<a href="#movementType">${MESSAGE}</a>`)
    expect(result).toMatch(
      new RegExp(`govuk-error-message">[\\s\\S]*?${MESSAGE}`)
    )
    expect(mocks.saveMovementType).not.toHaveBeenCalled()
  })

  test('POST saves the type and redirects to movement-details', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, headers } = await post(
      server,
      PAGE_URL,
      'movementType=on'
    )

    // Assert
    expect(mocks.saveMovementType).toHaveBeenCalledWith({
      ...REPORT,
      movementType: 'on'
    })
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-details`)
  })

  test('POST with the saved type redirects to movement-details without saving', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { headers } = await post(server, PAGE_URL, 'movementType=on')

    // Assert
    expect(mocks.saveMovementType).not.toHaveBeenCalled()
    expect(headers.location).toBe(`${REPORT_PATH}/movement-details`)
  })

  test('POST with return=check and the same type redirects to the check page without saving', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, headers } = await post(
      server,
      `${PAGE_URL}?return=check`,
      'movementType=on'
    )

    // Assert
    expect(mocks.saveMovementType).not.toHaveBeenCalled()
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/check-movement-details`)
  })

  test('POST with return=check and another type redirects to movement-details?return=check', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { headers } = await post(
      server,
      `${PAGE_URL}?return=check`,
      'movementType=off'
    )

    // Assert
    expect(mocks.saveMovementType).toHaveBeenCalledWith({
      ...REPORT,
      movementType: 'off'
    })
    expect(headers.location).toBe(
      `${REPORT_PATH}/movement-details?return=check`
    )
  })

  test('POST with a field sent twice answers 400', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode } = await post(
      server,
      PAGE_URL,
      'movementType=on&movementType=off'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(mocks.saveMovementType).not.toHaveBeenCalled()
  })

  test('a sent report redirects to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue({
      ...unsentReport('on'),
      status: 'SUBMITTED'
    })

    // Act
    const { statusCode, headers } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
  })

  test('a malformed submission id answers 404', async () => {
    // Act
    const { statusCode, result } = await server.inject({
      method: 'GET',
      url: '/holdings/22/001/0001/cattle/move/not-an-id/movement-type',
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(result).toContain('Page not found')
    expect(mocks.getSubmission).not.toHaveBeenCalled()
  })

  test('an id the holding does not have answers 404', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode, result } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(result).toContain('Page not found')
  })

  test('a client rejecting with Boom.serverUnavailable shows Cattle movements are currently unavailable. with a 503', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.serverUnavailable())

    // Act
    const { statusCode, result } = await server.inject({
      method: 'GET',
      url: PAGE_URL,
      auth: spokeAuth(createUser())
    })

    // Assert
    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(result).toContain('Cattle movements are currently unavailable.')
  })

  test('the back-office hub is answered page not found', async () => {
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
})
