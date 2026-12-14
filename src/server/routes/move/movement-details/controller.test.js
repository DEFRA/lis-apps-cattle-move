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
  replaceAnimals: vi.fn()
}))
vi.mock('#server/services/temporary-be4fe/data.js', () => ({
  getHoldingCattle: vi.fn(),
  findRegisteredEarTags: vi.fn()
}))

const REPORT = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const PAGE_URL = `${REPORT_PATH}/movement-details`
const CSRF_TOKEN = 'csrf-token'
const HOLDING_CATTLE = [
  { earTagNumber: 'UK200000000001' },
  { earTagNumber: 'UK200000000002' }
]

const mocks = {
  getSubmission: vi.mocked(submissionClient.getSubmission),
  getAnimals: vi.mocked(animalClient.getAnimals),
  replaceAnimals: vi.mocked(animalClient.replaceAnimals),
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
 * @returns {object} an unsent report
 */
function unsentReport(movementType) {
  return { ...REPORT, status: 'DRAFT', movementType, animals: [] }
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
 * @returns {string[]} the legends of the animal sections, in order
 */
function legends(html) {
  return [...html.matchAll(/<legend[^>]*>([^<]*)<\/legend>/g)].map((match) =>
    match[1].trim()
  )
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
    mocks.getHoldingCattle.mockResolvedValue(HOLDING_CATTLE)
    mocks.getAnimals.mockResolvedValue([])
    mocks.findRegisteredEarTags.mockResolvedValue([])
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  test('GET redirects to movement-type when no type is chosen', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport())

    // Act
    const { statusCode, headers } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/movement-type`)
  })

  test('GET shows one blank animal for a new report', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Movement details - /)
    expect(result).toContain(
      '<h1 class="govuk-heading-l">Movement details</h1>'
    )
    expect(legends(result)).toEqual(['Animal 1'])
    expect(fieldValue(result, 'earTagNumber-1')).toBe('')
    expect(fieldValue(result, 'movementDate-1')).toBe('')
    expect(result).toContain(
      'Enter the full animal ear tag number. For example, UK123456123456'
    )
    expect(result).toContain(
      'Select from the calendar or enter manually, for example 27/3/2026'
    )
    expect(result).toContain('Add another animal')
    expect(result).not.toContain('Remove')
    expect(result).toContain(`href="${REPORT_PATH}/movement-type"`)
    expect(result).not.toContain('There are no cattle currently registered')
  })

  test('GET shows the saved animals', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))
    mocks.getAnimals.mockResolvedValue([
      {
        animalId: 'UK200000000001',
        earTagNumber: 'UK200000000001',
        movementDate: '1/11/2026'
      },
      {
        animalId: 'UK200000000002',
        earTagNumber: 'UK 200000 000002',
        movementDate: '2/11/2026'
      }
    ])

    // Act
    const { statusCode, result } = await get(server, PAGE_URL)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(mocks.getAnimals).toHaveBeenCalledWith(REPORT)
    expect(legends(result)).toEqual(['Animal 1 of 2', 'Animal 2 of 2'])
    expect(fieldValue(result, 'earTagNumber-1')).toBe('UK200000000001')
    expect(fieldValue(result, 'movementDate-1')).toBe('1/11/2026')
    expect(fieldValue(result, 'earTagNumber-2')).toBe('UK 200000 000002')
    expect(fieldValue(result, 'movementDate-2')).toBe('2/11/2026')
    expect(result).toContain(
      'Enter all or part of the animal ear tag number, for example the last 3 digits or your herd mark'
    )
    expect(result).toContain(
      'Remove<span class="govuk-visually-hidden"> animal 2 of 2</span>'
    )
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
  })

  test("GET with recheck=1 shows the saved animals' errors with a 200", async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.getAnimals.mockResolvedValue([
      {
        animalId: 'UK200000000001',
        earTagNumber: 'UK200000000001',
        movementDate: '1/11/2026'
      }
    ])

    // Act
    const { statusCode, result } = await get(server, `${PAGE_URL}?recheck=1`)

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toMatch(/<title>\s*Error: Movement details - /)
    expect(result).toContain(
      '<a href="#earTagNumber-1">The animal ear tag number you have entered for animal 1 is already registered on your holding</a>'
    )
  })

  test('GET shows the no-cattle inset for an off movement on a holding with no cattle', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))
    mocks.getHoldingCattle.mockResolvedValue([])

    // Act
    const { result } = await get(server, PAGE_URL)

    // Assert
    expect(result).toContain(
      'There are no cattle currently registered on your holding.'
    )
    expect(fieldValue(result, 'earTagNumber-1')).toBe('')
  })

  test('POST add answers 200 with the typed rows and one more, and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK12345&movementDate=31%2F2%2F2026&action=add'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(legends(result)).toEqual(['Animal 1 of 2', 'Animal 2 of 2'])
    expect(fieldValue(result, 'earTagNumber-1')).toBe('UK12345')
    expect(fieldValue(result, 'movementDate-1')).toBe('31/2/2026')
    expect(fieldValue(result, 'earTagNumber-2')).toBe('')
    expect(result).not.toContain('There is a problem')
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
    expect(mocks.findRegisteredEarTags).not.toHaveBeenCalled()
  })

  test('POST remove-2 answers 200 without the second row, renumbered, and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK200000000001&movementDate=&earTagNumber=UK200000000002&movementDate=&earTagNumber=UK200000000003&movementDate=&action=remove-2'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(legends(result)).toEqual(['Animal 1 of 2', 'Animal 2 of 2'])
    expect(fieldValue(result, 'earTagNumber-1')).toBe('UK200000000001')
    expect(fieldValue(result, 'earTagNumber-2')).toBe('UK200000000003')
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST add opens the page at the new animal and each Remove at the animal before it, keeping return=check', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    const pageUrl = `${PAGE_URL}?return=check`

    // Act
    const { statusCode, result } = await post(
      server,
      pageUrl,
      'earTagNumber=UK400000000001&movementDate=&earTagNumber=UK400000000002&movementDate=&action=add'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toContain(
      '<fieldset class="govuk-fieldset app-add-another__item" id="animal-1" tabindex="-1">'
    )
    expect(result).toContain(
      '<fieldset class="govuk-fieldset app-add-another__item" id="animal-3" tabindex="-1">'
    )
    expect(result).toContain(
      `value="add" name="action" class="govuk-button govuk-button--secondary app-add-another__add-button" data-module="govuk-button" formaction="${pageUrl}#animal-4"`
    )
    expect(result).toContain(
      `value="remove-1" formaction="${pageUrl}#animal-1"`
    )
    expect(result).toContain(
      `value="remove-2" formaction="${pageUrl}#animal-1"`
    )
    expect(result).toContain(
      `value="remove-3" formaction="${pageUrl}#animal-2"`
    )
  })

  test('POST continue with errors posts Continue to the page itself, with no fragment', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=&movementDate=&action=continue'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toContain('There is a problem')
    expect(result).toContain(`action="${PAGE_URL}"`)
    expect(result).not.toMatch(/value="continue"[^>]*formaction/)
  })

  test('POST removing the last row shows one blank row', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK12345&movementDate=&action=remove-1'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.ok)
    expect(legends(result)).toEqual(['Animal 1'])
    expect(fieldValue(result, 'earTagNumber-1')).toBe('')
  })

  test('POST continue with nothing entered answers 400 with Enter at least one ear tag number', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=&movementDate=&action=continue'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(result).toMatch(/<title>\s*Error: Movement details - /)
    expect(result).toContain('There is a problem')
    expect(result).toContain(
      '<a href="#earTagNumber-1">Enter at least one ear tag number</a>'
    )
    expect(legends(result)).toEqual(['Animal 1'])
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST continue drops blank rows silently', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode, headers } = await post(
      server,
      PAGE_URL,
      'earTagNumber=&movementDate=&earTagNumber=UK200000000002&movementDate=1%2F11%2F2026&earTagNumber=&movementDate='
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/check-movement-details`)
    expect(mocks.replaceAnimals).toHaveBeenCalledWith({
      ...REPORT,
      animals: [{ earTagNumber: 'UK200000000002', movementDate: '1/11/2026' }]
    })
  })

  test('POST continue with a date and no ear tag answers 400 naming the animal', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=&movementDate=&earTagNumber=&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(legends(result)).toEqual(['Animal 1'])
    expect(fieldValue(result, 'movementDate-1')).toBe('1/11/2026')
    expect(result).toContain(
      '<a href="#earTagNumber-1">Enter the ear tag number for animal 1</a>'
    )
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST continue saves a spaced lower-case ear tag number in capitals with no spaces', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.findRegisteredEarTags.mockResolvedValue(['UK123456700123'])

    // Act
    const { statusCode } = await post(
      server,
      PAGE_URL,
      'earTagNumber=uk+123456+700123&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(mocks.replaceAnimals).toHaveBeenCalledWith({
      ...REPORT,
      animals: [{ earTagNumber: 'UK123456700123', movementDate: '1/11/2026' }]
    })
  })

  test('POST add keeps the ear tag numbers as typed', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const added = await post(
      server,
      PAGE_URL,
      'earTagNumber=uk+123456+700123&movementDate=&action=add'
    )

    // Assert
    expect(fieldValue(added.result, 'earTagNumber-1')).toBe('uk 123456 700123')
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST remove keeps the ear tag numbers as typed', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))

    // Act
    const removed = await post(
      server,
      PAGE_URL,
      'earTagNumber=uk+123456+700123&movementDate=&earTagNumber=uk+2&movementDate=&action=remove-2'
    )

    // Assert
    expect(fieldValue(removed.result, 'earTagNumber-1')).toBe(
      'uk 123456 700123'
    )
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST continue with an error shows the ear tag number as typed and saves nothing', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.findRegisteredEarTags.mockResolvedValue([])

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=uk+123456+700123&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.badRequest)
    expect(fieldValue(result, 'earTagNumber-1')).toBe('uk 123456 700123')
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('POST continue saves the rows in order and redirects to check-movement-details', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.findRegisteredEarTags.mockResolvedValue([
      'UK400000000001',
      'UK400000000002'
    ])

    // Act
    const { statusCode, headers } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK400000000002&movementDate=2%2F11%2F2026&earTagNumber=UK400000000001&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/check-movement-details`)
    expect(mocks.findRegisteredEarTags).toHaveBeenCalledOnce()
    expect(mocks.replaceAnimals).toHaveBeenCalledWith({
      ...REPORT,
      animals: [
        { earTagNumber: 'UK400000000002', movementDate: '2/11/2026' },
        { earTagNumber: 'UK400000000001', movementDate: '1/11/2026' }
      ]
    })
  })

  test('POST continue after Change redirects to check-movement-details', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    const { statusCode, headers } = await post(
      server,
      `${PAGE_URL}?return=check`,
      'earTagNumber=UK200000000001&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/check-movement-details`)
  })

  test('POST with one ear tag and one date (strings, not lists) is one row', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('off'))

    // Act
    await post(
      server,
      PAGE_URL,
      'earTagNumber=UK200000000001&movementDate=1%2F11%2F2026'
    )

    // Assert
    expect(mocks.replaceAnimals).toHaveBeenCalledWith({
      ...REPORT,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '1/11/2026' }]
    })
  })

  test.each(['delete', 'remove-0', 'remove-10000', 'add&action=add'])(
    'POST with an unknown action (%s) answers 400',
    async (action) => {
      // Arrange
      mocks.getSubmission.mockResolvedValue(unsentReport('on'))

      // Act
      const { statusCode } = await post(
        server,
        PAGE_URL,
        `earTagNumber=UK12345&movementDate=&action=${action}`
      )

      // Assert
      expect(statusCode).toBe(statusCodes.badRequest)
      expect(mocks.replaceAnimals).not.toHaveBeenCalled()
    }
  )

  test('a sent report redirects to its confirmation', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue({
      ...unsentReport('on'),
      status: 'SUBMITTED'
    })

    // Act
    const { statusCode, headers } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK12345&movementDate=&action=add'
    )

    // Assert
    expect(statusCode).toBe(302)
    expect(headers.location).toBe(`${REPORT_PATH}/confirmation`)
  })

  test('a failed lookup shows Cattle movements are currently unavailable. with a 503', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.findRegisteredEarTags.mockRejectedValue(Boom.serverUnavailable())

    // Act
    const { statusCode, result } = await post(
      server,
      PAGE_URL,
      'earTagNumber=UK400000000001&movementDate=1%2F11%2F2026&action=continue'
    )

    // Assert
    expect(statusCode).toBe(statusCodes.serviceUnavailable)
    expect(result).toContain('Cattle movements are currently unavailable.')
    expect(mocks.replaceAnimals).not.toHaveBeenCalled()
  })

  test('the first submit button in the form is Continue', async () => {
    // Arrange
    mocks.getSubmission.mockResolvedValue(unsentReport('on'))
    mocks.getAnimals.mockResolvedValue([
      { animalId: 'A', earTagNumber: 'UK400000000001', movementDate: '' },
      { animalId: 'B', earTagNumber: 'UK400000000002', movementDate: '' }
    ])

    // Act
    const { result } = await get(server, PAGE_URL)

    // Assert
    const form = result.slice(result.indexOf(`action="${PAGE_URL}"`))
    const firstButton = form.match(/<button[^>]*>/)[0]
    expect(firstButton).toContain('name="action"')
    expect(firstButton).toContain('value="continue"')
    expect(firstButton).toContain('type="submit"')
  })
})
