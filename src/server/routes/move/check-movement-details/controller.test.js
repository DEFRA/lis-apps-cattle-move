import Boom from '@hapi/boom'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import * as animalClient from '#server/services/be4fe/animal.js'
import * as dataClient from '#server/services/be4fe/data.js'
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
vi.mock('#server/services/be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const MOVE_PATH = '/holdings/22/001/0001/cattle/move'
const CSRF_TOKEN = 'csrf-token'
const ANIMAL = {
  animalId: 'UK200000000001',
  earTagNumber: 'UK200000000001',
  movementDate: '1/11/2026'
}
const HOLDING_CATTLE = [
  {
    earTagNumber: 'UK200000000001',
    dateOfBirth: '2023-02-01',
    sex: 'Male',
    breed: 'Aberdeen Angus'
  }
]

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimal: vi.mocked(animalClient.getAnimal),
  saveAnimal: vi.mocked(animalClient.saveAnimal),
  removeAnimal: vi.mocked(animalClient.removeAnimal),
  getHoldingCattle: vi.mocked(dataClient.getHoldingCattle),
  findRegisteredEarTags: vi.mocked(dataClient.findRegisteredEarTags)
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
 * @returns {string} the saved animal's check page
 */
function pageUrl(direction = 'off') {
  return `${reportPath(direction)}/animals/UK200000000001/check-movement-details`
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
 * @param {string} [direction]
 * @returns {object} an unsent report holding the animal
 */
function unsentReport(direction = 'off') {
  return {
    cph: '22/001/0001',
    direction,
    submissionId: '7ZK-M3Q-A9D',
    status: 'DRAFT',
    animals: [{ animalId: 'UK200000000001' }]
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
 * @returns {Promise<object>} the response to Continue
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

describe('check movement details page', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-05T10:00:00Z'))
    mocks.getAnimal.mockResolvedValue(ANIMAL)
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  test('GET for an off movement plays the saved animal back with its herd record', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getAnimal).toHaveBeenCalledWith({
      cph: '22/001/0001',
      direction: 'off',
      submissionId: '7ZK-M3Q-A9D',
      animalId: 'UK200000000001'
    })
    expect(mocks.getHoldingCattle).toHaveBeenCalledWith({ cph: '22/001/0001' })
    expect(result).toMatch(/<title>\s*Check off-movement details - /)
    expect(result).toContain('Check details</h1>')
    expect(result).toContain('1 November 2026')
    expect(result).toContain('UK 200000 000001')
    expect(result).toContain('Aberdeen Angus')
    expect(result).not.toContain('Movement type')
    expect(result).not.toContain('Remove')
  })

  test('GET for an on movement reads no cattle', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await get(server, pageUrl('on'))

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Check on-movement details - /)
    expect(result).not.toContain('Date of birth')
    expect(mocks.getHoldingCattle).not.toHaveBeenCalled()
  })

  test('GET for an animal the report does not hold is Page not found', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())
    mocks.getAnimal.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(result).toContain('Page not found')
  })

  test.each([
    ['GET', get],
    ['POST', post]
  ])(
    '%s for an animal since removed goes to the summary',
    async (_method, send) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue({
        ...unsentReport(),
        animals: [{ animalId: 'UK200000000002' }]
      })

      // Act
      const { statusCode, headers } = await send(server, pageUrl())

      // Assert
      expect(statusCode).toBe(302)
      expect(headers.location).toBe(`${reportPath()}/movement-summary`)
      expect(mocks.getAnimal).not.toHaveBeenCalled()
    }
  )

  test('POST for an animal that still passes goes on to the summary and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, headers } = await post(server, pageUrl())

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/movement-summary`)
    expect(mocks.saveAnimal).not.toHaveBeenCalled()
    expect(mocks.removeAnimal).not.toHaveBeenCalled()
  })

  test.each([
    ['', 'check'],
    ['?return=summary', 'summary-check']
  ])(
    'POST%s for an animal that no longer passes goes to Movement details to show its errors, saving nothing',
    async (query, word) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue(unsentReport())
      mocks.getHoldingCattle.mockResolvedValue([])

      // Act
      const { statusCode, headers } = await post(server, `${pageUrl()}${query}`)

      // Assert
      expect(statusCode).toBe(302)
      expect(headers.location).toBe(
        `${reportPath()}/animals/UK200000000001/movement-details?return=${word}&recheck=1`
      )
      expect(mocks.saveAnimal).not.toHaveBeenCalled()
      expect(mocks.removeAnimal).not.toHaveBeenCalled()
    }
  )

  test.each([
    ['with a slash', 'UK2000/00000001'],
    ['over 20 characters', 'UK2000000000000000001']
  ])('GET for an animal id %s is not found', async (_description, animalId) => {
    // Act
    const { statusCode } = await get(
      server,
      `${reportPath()}/animals/${animalId}/check-movement-details`
    )

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(mocks.getSubmission).not.toHaveBeenCalled()
  })
})
