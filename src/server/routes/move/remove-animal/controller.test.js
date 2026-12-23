import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as animalClient from '#server/services/be4fe/animal.js'
import * as submissionClient from '#server/services/be4fe/submission.js'

vi.mock('#server/services/be4fe/submission.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getSubmission: vi.fn()
}))
vi.mock('#server/services/be4fe/animal.js', () => ({
  getAnimal: vi.fn(),
  saveAnimal: vi.fn(),
  removeAnimal: vi.fn()
}))

const MOVE_PATH = '/holdings/22/001/0001/cattle/move'
const CSRF_TOKEN = 'csrf-token'

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimal: vi.mocked(animalClient.getAnimal),
  removeAnimal: vi.mocked(animalClient.removeAnimal)
}

/**
 * @param {string} [direction]
 * @returns {string} the report's path in that direction
 */
function reportPath(direction = 'off') {
  return `${MOVE_PATH}/${direction}/7ZK-M3Q-A9D`
}

/**
 * @param {string} [direction]
 * @returns {string} the removal prompt of UK200000000001
 */
function pageUrl(direction = 'off') {
  return `${reportPath(direction)}/animals/UK200000000001/remove`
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
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {string} [options.status]
 * @param {string[]} [options.animalIds] - the animals queued
 * @returns {object} the report
 */
function report({
  direction = 'off',
  status = 'DRAFT',
  animalIds = ['UK200000000001', 'UK200000000002']
} = {}) {
  return {
    cph: '22/001/0001',
    direction,
    submissionId: '7ZK-M3Q-A9D',
    status,
    animals: animalIds.map((animalId) => ({ animalId }))
  }
}

/**
 * @param {object} server
 * @param {string} url
 * @returns {Promise<object>} the response
 */
function get(server, url) {
  return server.inject({
    method: 'GET',
    url,
    auth: spokeAuth(createUser()),
    headers: { 'x-lis-csrf-token': CSRF_TOKEN }
  })
}

/**
 * @param {object} server
 * @param {string} url
 * @returns {Promise<object>} the response to Yes
 */
function post(server, url) {
  return server.inject({
    method: 'POST',
    url,
    auth: spokeAuth(createUser()),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload: `_csrf=${CSRF_TOKEN}`
  })
}

describe('remove animal page', () => {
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

  test('GET for a queued animal asks to confirm, removing nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(
      /<title>\s*Remove UK 200000 000001 from the movement - /
    )
    expect(result).toContain(
      '<h1 class="govuk-heading-l">Are you sure you want to remove this animal from the movement?</h1>'
    )
    expect(result).toContain('Ear tag number: UK 200000 000001')
    expect(mocks.removeAnimal).not.toHaveBeenCalled()
    expect(mocks.getAnimal).not.toHaveBeenCalled()
  })

  test('GET for an animal not in the movement goes to the summary', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(
      report({ animalIds: ['UK200000000002'] })
    )

    // Act
    const { statusCode, headers, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/movement-summary`)
    expect(result).toBe('')
  })

  test('No is a link styled as a button, with no role and no script', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { result } = await get(server, pageUrl())

    // Assert
    const no = result.match(/<a [^>]*>\s*No\s*<\/a>/)?.[0]
    expect(no).toContain('class="govuk-button govuk-button--secondary"')
    expect(no).toContain(`href="${reportPath()}/movement-summary"`)
    expect(no).not.toContain('role=')
    expect(no).not.toContain('data-module')
  })

  test('Yes is a submit button inside the form with its security token', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report())

    // Act
    const { result } = await get(server, pageUrl())

    // Assert
    const form = result.match(/<form[\s\S]*?<\/form>/)?.[0]
    expect(form).toContain(`action="${pageUrl()}"`)
    expect(form).toMatch(/name="_csrf"[^>]*value="csrf-token"/)
    expect(form).toMatch(/<button type="submit"[^>]*>\s*Yes\s*<\/button>/)
  })

  test.each(['off', 'on'])(
    'POST removes the %s animal by its plain ear tag and returns to the summary',
    async (direction) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue(report({ direction }))

      // Act
      const { statusCode, headers } = await post(server, pageUrl(direction))

      // Assert
      expect(statusCode).toBe(302)
      expect(headers.location).toBe(`${reportPath(direction)}/movement-summary`)
      expect(mocks.removeAnimal).toHaveBeenCalledTimes(1)
      expect(mocks.removeAnimal).toHaveBeenCalledWith({
        cph: '22/001/0001',
        direction,
        submissionId: '7ZK-M3Q-A9D',
        animalId: 'UK200000000001'
      })
    }
  )

  test('POST for an animal already gone still returns to the summary', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(
      report({ animalIds: ['UK200000000002'] })
    )
    mocks.removeAnimal.mockResolvedValue()

    // Act
    const { statusCode, headers } = await post(server, pageUrl())

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/movement-summary`)
  })

  test.each(['GET', 'POST'])(
    '%s for a sent movement goes to its confirmation',
    async (method) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue(report({ status: 'SUBMITTED' }))

      // Act
      const { statusCode, headers } =
        method === 'GET'
          ? await get(server, pageUrl())
          : await post(server, pageUrl())

      // Assert
      expect(statusCode).toBe(302)
      expect(headers.location).toBe(`${reportPath()}/confirmation`)
      expect(mocks.removeAnimal).not.toHaveBeenCalled()
    }
  )
})
