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
    getSubmission: vi.fn()
  })
)
vi.mock('#server/services/temporary-be4fe/animal.js', () => ({
  getAnimals: vi.fn(),
  replaceAnimals: vi.fn(),
  removeAnimal: vi.fn()
}))
vi.mock('#server/services/temporary-be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const REPORT = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const PAGE_URL = `${REPORT_PATH}/check-movement-details`
const CSRF_TOKEN = 'csrf-token'
const HOLDING_CATTLE = [
  {
    earTagNumber: 'UK200000000001',
    dateOfBirth: '2023-02-01',
    sex: 'Male',
    breed: 'Aberdeen Angus'
  },
  {
    earTagNumber: 'UK200000000002',
    dateOfBirth: '2023-02-08',
    sex: 'Male',
    breed: 'Hereford'
  }
]
const FIRST = {
  animalId: 'UK200000000001',
  earTagNumber: 'UK200000000001',
  movementDate: '26/11/2026'
}
const SECOND = {
  animalId: 'UK200000000002',
  earTagNumber: 'UK200000000002',
  movementDate: '26/11/2026'
}

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimals: vi.mocked(animalClient.getAnimals),
  removeAnimal: vi.mocked(animalClient.removeAnimal),
  getHoldingCattle: vi.mocked(dataClient.getHoldingCattle),
  findRegisteredEarTags: vi.mocked(dataClient.findRegisteredEarTags)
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
 * @param {object[]} [animals] - the animals saved in the report
 * @returns {object} an unsent report, which names its animals by id only, as
 *   the submission client gives it
 */
function unsentReport(movementType, animals = [FIRST]) {
  return {
    ...REPORT,
    status: 'DRAFT',
    movementType,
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
 * @param {string} fields - the form's fields as posted, beside its token
 * @param {object} [options]
 * @param {boolean} [options.withToken] - whether the post carries the token
 * @returns {Promise<object>} the response
 */
function post(server, fields, { withToken = true } = {}) {
  const payload = [withToken && `_csrf=${CSRF_TOKEN}`, fields]
    .filter(Boolean)
    .join('&')

  return server.inject({
    method: 'POST',
    url: PAGE_URL,
    auth: spokeAuth(createUser()),
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': 'same-origin',
      'x-lis-csrf-token': CSRF_TOKEN
    },
    payload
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
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.findRegisteredEarTags.mockResolvedValue([])
    mocks.getAnimals.mockResolvedValue([FIRST])
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('GET redirects to movement-type with no type', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, headers } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('GET redirects to movement-type with no animals', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off', []))

    // Act
    const { statusCode, headers } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('GET plays the movement back', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off', [FIRST, SECOND]))
    mocks.getAnimals.mockResolvedValue([FIRST, SECOND])

    // Act
    const { statusCode, result } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getAnimals).toHaveBeenCalledWith(REPORT)
    expect(mocks.getHoldingCattle).toHaveBeenCalledWith({ cph: REPORT.cph })
    expect(result).toMatch(/<title>\s*Check movement details - /)
    expect(result).toContain('Off movement')
    expect(result).toContain('UK 200000 000001')
    expect(result).toContain('Aberdeen Angus')
    expect(result).toContain('26 November 2026')
    expect(result).toContain(`href="${REPORT_PATH}/movement-type?return=check"`)
    expect(result).toContain(
      `href="${REPORT_PATH}/movement-details?return=check#earTagNumber-2"`
    )
    expect(result).toContain(
      'Change<span class="govuk-visually-hidden"> animal 2</span>'
    )
    expect(result).toContain('name="remove" value="UK200000000002"')
    expect(result).toContain(
      'Remove<span class="govuk-visually-hidden"> animal 2</span>'
    )
    expect(result).toContain(
      '<div class="govuk-summary-card" id="animal-2" tabindex="-1">'
    )
    expect(result).toContain(`action="${PAGE_URL}#animal-1"`)
  })

  test('POST remove takes the animal out and redirects to the check page', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off', [FIRST, SECOND]))

    // Act
    const { statusCode, headers } = await post(server, 'remove=UK200000000001')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(PAGE_URL)
    expect(mocks.removeAnimal).toHaveBeenCalledWith({
      ...REPORT,
      animalId: 'UK200000000001'
    })
  })

  test('POST remove of an animal the report does not have still redirects', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode, headers } = await post(server, 'remove=UK999999999999')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(PAGE_URL)
  })

  test('POST continue redirects to submit when every animal still passes', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode, headers } = await post(server, '')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/submit`)
    expect(mocks.removeAnimal).not.toHaveBeenCalled()
  })

  test('POST continue redirects to movement-details?return=check&recheck=1 when an animal no longer passes', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))
    mocks.getHoldingCattle.mockResolvedValue([HOLDING_CATTLE[1]])

    // Act
    const { statusCode, headers } = await post(server, '')

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(
      `${REPORT_PATH}/movement-details?return=check&recheck=1`
    )
  })

  test('POST with a malformed remove answers 400', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode } = await post(server, 'remove=..%2Fsubmit')

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(mocks.removeAnimal).not.toHaveBeenCalled()
  })

  test('POST remove without a CSRF token is refused', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off', [FIRST, SECOND]))

    // Act
    const { statusCode } = await post(server, 'remove=UK200000000001', {
      withToken: false
    })

    // Assert
    expect(statusCode).toBe(statusCodes.forbidden)
    expect(mocks.removeAnimal).not.toHaveBeenCalled()
  })

  test('a sent report redirects to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue({
      ...unsentReport('off'),
      status: 'SUBMITTED'
    })

    // Act
    const { statusCode, headers } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
  })

  test('a failing client shows Cattle movements are currently unavailable. with a 503', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))
    mocks.getHoldingCattle.mockRejectedValue(Boom.serverUnavailable())

    // Act
    const { statusCode, result } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(result).toContain('Cattle movements are currently unavailable.')
  })
})
