import Boom from '@hapi/boom'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as submissionClient from '#server/services/be4fe/submission.js'

vi.mock('#server/services/be4fe/submission.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getDraftReport: vi.fn(),
  startNewReport: vi.fn(),
  getSubmission: vi.fn()
}))

const HOLDING_PATH = '/holdings/22/001/0001/cattle/move'
const CSRF_TOKEN = 'csrf-token'
const DRAFT = {
  submissionId: '7ZK-M3Q-A9D',
  createdDate: '2026-11-13T10:00:00Z',
  animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
}

const mocks = {
  getDraftReport: vi.mocked(submissionClient.getDraftReport),
  startNewReport: vi.mocked(submissionClient.startNewReport),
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
 * @param {object} server
 * @param {string} url
 * @returns {Promise<object>} the response
 */
function get(server, url) {
  return server.inject({ method: 'GET', url, auth: spokeAuth(createUser()) })
}

/**
 * @param {object} server
 * @param {string} url
 * @param {object} [auth] - by default the keeper, through the front office
 * @returns {Promise<object>} the response to Continue draft
 */
function continueDraft(server, url, auth = spokeAuth(createUser())) {
  return server.inject({
    method: 'POST',
    url,
    auth,
    headers: {
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload: { _csrf: CSRF_TOKEN, startOrContinue: 'continue' }
  })
}

describe('move routes', () => {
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

  test.each(['off', 'on'])(
    'GET the %s entry starts the report in that direction',
    async (direction) => {
      // Arrange
      mocks.getDraftReport.mockResolvedValue(null)
      mocks.startNewReport.mockResolvedValue({ submissionId: '7ZK-M3Q-A9D' })

      // Act
      const { statusCode, headers } = await get(
        server,
        `${HOLDING_PATH}/${direction}`
      )

      // Assert
      expect(statusCode).toBe(302)
      expect(headers.location).toBe(
        `${HOLDING_PATH}/${direction}/7ZK-M3Q-A9D/movement-details`
      )
      expect(mocks.startNewReport).toHaveBeenCalledWith({
        cph: '22/001/0001',
        direction
      })
    }
  )

  test.each(['off', 'on'])(
    'GET the %s entry asks whether to start again or continue a draft with an animal',
    async (direction) => {
      // Arrange
      mocks.getDraftReport.mockResolvedValue(DRAFT)

      // Act
      const { statusCode, payload } = await get(
        server,
        `${HOLDING_PATH}/${direction}`
      )

      // Assert
      const radios = payload.match(/<input[^>]*type="radio"[^>]*>/g)
      const visible = payload.replaceAll(/\s+/g, ' ')
      expect(statusCode).toBe(statusCodes.ok)
      expect(visible).toMatch(
        new RegExp(
          `<legend[^>]*> <h1[^>]*> Start or continue ${direction}-movement report </h1> </legend>`
        )
      )
      expect(visible).toMatch(
        new RegExp(
          `id="startOrContinue-hint"[^>]*> If you start a new ${direction}-movement report, your previous draft will be deleted\\. <`
        )
      )
      expect(radios).toEqual([
        expect.stringMatching(/name="startOrContinue"[^>]*value="new"/),
        expect.stringMatching(/name="startOrContinue"[^>]*value="continue"/)
      ])
      expect(radios.join()).not.toMatch(/\schecked/)
      expect(visible).toMatch(
        /id="startOrContinue-2-item-hint"[^>]*> Date started: 13 Nov 2026 </
      )
    }
  )

  test('POST on the entry address continues the draft at its summary', async () => {
    // Arrange
    mocks.getDraftReport.mockResolvedValue(DRAFT)

    // Act
    const { statusCode, headers } = await continueDraft(
      server,
      `${HOLDING_PATH}/off`
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(
      `${HOLDING_PATH}/off/7ZK-M3Q-A9D/movement-summary`
    )
  })

  test.each([
    [
      'by a keeper who may report movements on another holding only',
      'off',
      spokeAuth({
        ...createUser(),
        statements: [{ ...createUser().statements[0], cphs: ['33/001/0001'] }]
      })
    ],
    [
      'from the back office',
      'off',
      {
        ...spokeAuth(createUser()),
        credentials: { user: createUser(), caller: 'lis-hubs-back-office' }
      }
    ],
    ['with a direction other than off or on', 'sideways', undefined]
  ])(
    'POST on the entry address %s is not found',
    async (_description, direction, auth) => {
      // Act
      const { statusCode } = await continueDraft(
        server,
        `${HOLDING_PATH}/${direction}`,
        auth
      )

      // Assert
      expect(statusCode).toBe(statusCodes.notFound)
      expect(mocks.getDraftReport).not.toHaveBeenCalled()
      expect(mocks.startNewReport).not.toHaveBeenCalled()
    }
  )

  test.each([
    ['no direction', HOLDING_PATH],
    ['a direction other than off or on', `${HOLDING_PATH}/sideways`],
    [
      'a report page under another direction',
      `${HOLDING_PATH}/sideways/7ZK-M3Q-A9D/confirmation`
    ]
  ])('GET with %s is not found', async (_description, url) => {
    // Act
    const { statusCode } = await get(server, url)

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(mocks.getDraftReport).not.toHaveBeenCalled()
    expect(mocks.startNewReport).not.toHaveBeenCalled()
    expect(mocks.getSubmission).not.toHaveBeenCalled()
  })

  test.each(['GET', 'POST'])(
    'registers an animal check page for %s',
    (method) => {
      // Act
      const route = server.match(
        method,
        `${HOLDING_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/check-movement-details`
      )

      // Assert
      expect(route?.path).toBe(
        '/holdings/{cph*3}/cattle/move/{direction}/{submissionId}/animals/{animalId}/check-movement-details'
      )
    }
  )

  test.each(['GET', 'POST'])('registers the summary for %s', (method) => {
    // Act
    const route = server.match(
      method,
      `${HOLDING_PATH}/off/7ZK-M3Q-A9D/movement-summary`
    )

    // Assert
    expect(route?.path).toBe(
      '/holdings/{cph*3}/cattle/move/{direction}/{submissionId}/movement-summary'
    )
  })

  test.each(['GET', 'POST'])(
    'registers an animal removal prompt for %s',
    (method) => {
      // Act
      const route = server.match(
        method,
        `${HOLDING_PATH}/off/7ZK-M3Q-A9D/animals/UK200000000001/remove`
      )

      // Assert
      expect(route?.path).toBe(
        '/holdings/{cph*3}/cattle/move/{direction}/{submissionId}/animals/{animalId}/remove'
      )
    }
  )

  test('GET of a report the BE4FE does not hold in that direction is Page not found', async () => {
    // Arrange
    mocks.getSubmission.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode, result } = await get(
      server,
      `${HOLDING_PATH}/on/7ZK-M3Q-A9D/confirmation`
    )

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(mocks.getSubmission).toHaveBeenCalledWith({
      cph: '22/001/0001',
      direction: 'on',
      submissionId: '7ZK-M3Q-A9D'
    })
    expect(result).toContain('Page not found')
  })
})
