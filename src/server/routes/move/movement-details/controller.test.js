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
  saveAnimal: vi.fn()
}))
vi.mock('#server/services/be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const REPORT = {
  cph: '22/001/0001',
  direction: 'off',
  submissionId: '7ZK-M3Q-A9D'
}
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D'
const NEW_URL = `${REPORT_PATH}/movement-details`
const ANIMAL_URL = `${REPORT_PATH}/animals/UK200000000001/movement-details`
const CSRF_TOKEN = 'csrf-token'
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001' },
  { earTagNumber: 'UK200000000002' }
]
const VALID = 'movementDate=1%2F11%2F2026&earTagNumber=uk200000%20000001'

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimal: vi.mocked(animalClient.getAnimal),
  saveAnimal: vi.mocked(animalClient.saveAnimal),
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
 * @param {string[]} [animalIds] - the ids of the report's animals
 * @returns {object} an unsent report
 */
function unsentReport(animalIds = []) {
  return {
    ...REPORT,
    status: 'DRAFT',
    animals: animalIds.map((animalId) => ({ animalId }))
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
 * @param {string} id
 * @returns {string | undefined} the value of the input with that id
 */
function fieldValue(html, id) {
  const input = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0]

  return input?.match(/value="([^"]*)"/)?.[1] ?? (input ? '' : undefined)
}

describe('movement details page', () => {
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
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.resetAllMocks()
  })

  test('GET for a new animal shows both fields blank, the date first', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, result } = await get(server, NEW_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Off-movement details - /)
    expect(result).toContain('Movement details</h1>')
    expect(fieldValue(result, 'movementDate')).toBe('')
    expect(fieldValue(result, 'earTagNumber')).toBe('')
    expect(result.indexOf('id="movementDate"')).toBeLessThan(
      result.indexOf('id="earTagNumber"')
    )
    expect(result).not.toContain('Add another animal')
    expect(mocks.getAnimal).not.toHaveBeenCalled()
  })

  test('GET for an on movement shows a plain input and reads no cattle', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue({
      ...unsentReport(),
      direction: 'on'
    })

    // Act
    const { statusCode, result } = await get(
      server,
      '/holdings/22/001/0001/cattle/move/on/7ZK-M3Q-A9D/movement-details'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*On-movement details - /)
    expect(result).toContain('On-movement date')
    expect(result).toContain(
      'Enter the full animal ear tag number. For example, UK123456123456'
    )
    expect(mocks.getHoldingCattle).not.toHaveBeenCalled()
  })

  test('GET for a saved animal shows its values', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.getAnimal.mockResolvedValue({
      animalId: 'UK200000000001',
      earTagNumber: 'UK200000000001',
      movementDate: '1/11/2026'
    })

    // Act
    const { statusCode, result } = await get(server, ANIMAL_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getAnimal).toHaveBeenCalledWith({
      ...REPORT,
      animalId: 'UK200000000001'
    })
    expect(fieldValue(result, 'movementDate')).toBe('1/11/2026')
    expect(fieldValue(result, 'earTagNumber')).toBe('UK200000000001')
  })

  test('GET for an animal the report holds but the BE4FE cannot read is Page not found', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.getAnimal.mockRejectedValue(Boom.notFound())

    // Act
    const { statusCode, result } = await get(server, ANIMAL_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(result).toContain('Page not found')
  })

  test('GET for an animal since removed goes to the summary', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000002']))

    // Act
    const { statusCode, headers } = await get(server, ANIMAL_URL)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-summary`)
    expect(mocks.getAnimal).not.toHaveBeenCalled()
  })

  test('POST for an animal since removed goes to the summary and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000002']))

    // Act
    const { statusCode, headers } = await post(server, ANIMAL_URL, VALID)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-summary`)
    expect(mocks.saveAnimal).not.toHaveBeenCalled()
  })

  test('GET with recheck=1 shows the saved animal errors with 200', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.getAnimal.mockResolvedValue({
      animalId: 'UK200000000001',
      earTagNumber: 'UK200000000001',
      movementDate: '1/11/2026'
    })
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { statusCode, result } = await get(server, `${ANIMAL_URL}?recheck=1`)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toContain(
      'The animal ear tag number you have entered is not registered on your holding'
    )
  })

  test('POST that is not valid shows the errors as typed with 400 and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, result } = await post(
      server,
      NEW_URL,
      'movementDate=31%2F2%2F2026&earTagNumber='
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toMatch(/<title>\s*Error: Off-movement details - /)
    expect(result).toContain('There is a problem')
    expect(result).toContain(
      'Movement date must be a real date, for example 27/3/2026'
    )
    expect(result).toContain('Enter the ear tag number')
    expect(fieldValue(result, 'movementDate')).toBe('31/2/2026')
    expect(mocks.saveAnimal).not.toHaveBeenCalled()
  })

  test('POST valid for a new animal saves it once and goes to its check page', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())
    mocks.saveAnimal.mockResolvedValue({ animalId: 'UK200000000001' })

    // Act
    const { statusCode, headers } = await post(server, NEW_URL, VALID)

    // Assert
    expect(statusCode).toBe(302)
    expect(mocks.saveAnimal).toHaveBeenCalledOnce()
    expect(mocks.saveAnimal).toHaveBeenCalledWith({
      ...REPORT,
      animalId: undefined,
      animal: { earTagNumber: 'UK200000000001', movementDate: '1/11/2026' }
    })
    expect(headers.location).toBe(
      `${REPORT_PATH}/animals/UK200000000001/check-movement-details`
    )
  })

  test('POST valid for a new animal the report already holds updates that animal', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.saveAnimal.mockResolvedValue({ animalId: 'UK200000000001' })

    // Act
    const { statusCode, headers } = await post(server, NEW_URL, VALID)

    // Assert
    expect(statusCode).toBe(302)
    expect(mocks.saveAnimal).toHaveBeenCalledOnce()
    expect(mocks.saveAnimal).toHaveBeenCalledWith({
      ...REPORT,
      animalId: 'UK200000000001',
      animal: { earTagNumber: 'UK200000000001', movementDate: '1/11/2026' }
    })
    expect(headers.location).toBe(
      `${REPORT_PATH}/animals/UK200000000001/check-movement-details`
    )
  })

  test('POST valid for a saved animal with a changed ear tag moves it to the new id', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.saveAnimal.mockResolvedValue({ animalId: 'UK200000000002' })

    // Act
    const { statusCode, headers } = await post(
      server,
      ANIMAL_URL,
      'movementDate=1%2F11%2F2026&earTagNumber=UK200000000002'
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(mocks.saveAnimal).toHaveBeenCalledWith({
      ...REPORT,
      animalId: 'UK200000000001',
      animal: { earTagNumber: 'UK200000000002', movementDate: '1/11/2026' }
    })
    expect(headers.location).toBe(
      `${REPORT_PATH}/animals/UK200000000002/check-movement-details`
    )
  })

  test('POST valid from a Change link reached from the summary returns through the check page to it', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))
    mocks.saveAnimal.mockResolvedValue({ animalId: 'UK200000000001' })

    // Act
    const { headers } = await post(
      server,
      `${ANIMAL_URL}?return=summary-check`,
      VALID
    )

    // Assert
    expect(headers.location).toBe(
      `${REPORT_PATH}/animals/UK200000000001/check-movement-details?return=summary`
    )
  })

  test.each([NEW_URL, ANIMAL_URL])(
    'POST to %s with the ear tag sent twice is a bad request',
    async (url) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue(unsentReport(['UK200000000001']))

      // Act
      const { statusCode } = await post(
        server,
        url,
        `${VALID}&earTagNumber=UK200000000002`
      )

      // Assert
      expect(statusCode).toBe(statusCodes.badRequest)
      expect(mocks.saveAnimal).not.toHaveBeenCalled()
    }
  )

  test('GET for a malformed animal id is not found', async () => {
    // Act
    const { statusCode } = await get(
      server,
      `${REPORT_PATH}/animals/UK-2000/movement-details`
    )

    // Assert
    expect(statusCode).toBe(statusCodes.notFound)
    expect(mocks.getSubmission).not.toHaveBeenCalled()
  })
})
