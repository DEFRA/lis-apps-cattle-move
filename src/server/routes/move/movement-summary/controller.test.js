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
  getAnimals: vi.fn()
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
  movementDate: '26/11/2026'
}
const SECOND_ANIMAL = {
  animalId: 'UK200000000002',
  earTagNumber: 'UK200000000002',
  movementDate: '26/11/2026'
}
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001', sex: 'Male', breed: 'Aberdeen Angus' }
]

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimals: vi.mocked(animalClient.getAnimals),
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
 * @returns {string} the summary's address
 */
function pageUrl(direction = 'off') {
  return `${reportPath(direction)}/movement-summary`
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
 * @param {object[]} animals
 * @param {object} [options]
 * @param {string} [options.direction]
 * @param {string} [options.status]
 * @returns {object} a report holding the animals
 */
function report(animals, { direction = 'off', status = 'DRAFT' } = {}) {
  mocks.getAnimals.mockResolvedValue(animals)

  return {
    cph: '22/001/0001',
    direction,
    submissionId: '7ZK-M3Q-A9D',
    status,
    animals: animals.map(({ animalId }) => ({ animalId }))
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
 * @param {string} [answer] - the answer to "Add more animals", if any
 * @returns {Promise<object>} the response to Continue
 */
function post(server, url, answer) {
  const fields = new URLSearchParams({ _csrf: CSRF_TOKEN })

  if (answer !== undefined) {
    fields.set('addAnother', answer)
  }

  return server.inject({
    method: 'POST',
    url,
    auth: spokeAuth(createUser()),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload: fields.toString()
  })
}

describe('movement summary page', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue([])
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('GET lists the animals of an off movement with their herd record', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getAnimals).toHaveBeenCalledWith({
      cph: '22/001/0001',
      direction: 'off',
      submissionId: '7ZK-M3Q-A9D'
    })
    expect(result).toMatch(/<title>\s*Off-movement summary - /)
    expect(result).toContain('Off-movement summary</h1>')
    expect(result).toContain('Animals moving off your holding')
    expect(result).toContain(
      `href="${reportPath()}/animals/UK200000000001/check-movement-details?return=summary"`
    )
    expect(result).toContain('Aberdeen Angus')
    expect(result).toContain('26 November 2026')
    expect(result).toContain('Ready to send')
    expect(result).toContain(
      `href="${reportPath()}/animals/UK200000000001/remove">Remove<span class="govuk-visually-hidden"> UK 200000 000001</span>`
    )
    expect(result).toContain('Add more animals')
    expect(result).not.toContain('There is a problem')
  })

  test('GET of an on movement has no Sex or Breed columns', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL], { direction: 'on' }))
    mocks.findRegisteredEarTags.mockResolvedValue(['UK200000000001'])
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, result } = await get(server, pageUrl('on'))

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*On-movement summary - /)
    expect(result).toContain('Animals moving onto your holding')
    expect(result).not.toContain('>Sex<')
    expect(result).not.toContain('>Breed<')
  })

  test('GET with no animals says so rather than redirecting', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([]))

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toContain('No animals have been added.')
    expect(result).not.toContain('id="animals"')
  })

  test('GET with recheck=1 names an animal no longer on the holding', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, result } = await get(server, `${pageUrl()}?recheck=1`)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Error: Off-movement summary - /)
    expect(result).toContain(
      'href="#animal-UK200000000001">UK 200000 000001 is not registered on your holding'
    )
  })

  test('GET without recheck shows no error for an animal no longer on the holding', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, result } = await get(server, pageUrl())

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).not.toContain('There is a problem')
    expect(result).toContain('Not supplied')
  })

  test('POST yes opens a blank Movement details', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))

    // Act
    const { statusCode, headers } = await post(server, pageUrl(), 'yes')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/movement-details`)
  })

  test('POST yes with 60 animals queued still opens Movement details', async () => {
    // Arrange
    const animals = Array.from({ length: 60 }, (_, index) => ({
      animalId: `UK2000000001${String(index).padStart(2, '0')}`,
      earTagNumber: `UK2000000001${String(index).padStart(2, '0')}`,
      movementDate: '26/11/2026'
    }))
    mocks.getSubmission.mockResolvedValue(report(animals))

    // Act
    const { statusCode, headers } = await post(server, pageUrl(), 'yes')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/movement-details`)
  })

  test('POST no with no animals asks for one', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([]))

    // Act
    const { statusCode, result } = await post(server, pageUrl(), 'no')

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toContain(
      'href="#addAnother">Add at least one animal before continuing'
    )
    expect(result).toMatch(/value="no"\s+checked/)
  })

  test.each([
    ['no answer', undefined],
    ['an answer that is not yes or no', 'maybe']
  ])('POST with %s asks for one', async (_description, answer) => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))

    // Act
    const { statusCode, result } = await post(server, pageUrl(), answer)

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toMatch(/<title>\s*Error: Off-movement summary - /)
    expect(result).toContain(
      'href="#addAnother">Select yes to add more animals or no to continue'
    )
  })

  test('POST no with an off-movement animal no longer on the holding names it', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, result } = await post(server, pageUrl(), 'no')

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toContain(
      'href="#animal-UK200000000001">UK 200000 000001 is not registered on your holding'
    )
  })

  test('POST no names each on-movement animal that may not be moved now', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(
      report([ANIMAL, SECOND_ANIMAL], { direction: 'on' })
    )
    mocks.getHoldingCattle.mockResolvedValue([
      { earTagNumber: 'UK200000000002' }
    ])
    mocks.findRegisteredEarTags.mockResolvedValue(['UK200000000002'])

    // Act
    const { statusCode, result } = await post(server, pageUrl('on'), 'no')

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toContain('UK 200000 000001 is not registered</a>')
    expect(result).toContain(
      'UK 200000 000002 is already registered on your holding'
    )
  })

  test('POST no with every animal valid goes on to submit', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(report([ANIMAL]))

    // Act
    const { statusCode, headers } = await post(server, pageUrl(), 'no')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/submit`)
  })

  test('POST for a sent movement goes to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(
      report([ANIMAL], { status: submissionClient.SUBMITTED_STATUS })
    )

    // Act
    const { statusCode, headers } = await post(server, pageUrl(), 'no')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${reportPath()}/confirmation`)
    expect(mocks.getAnimals).not.toHaveBeenCalled()
  })
})
