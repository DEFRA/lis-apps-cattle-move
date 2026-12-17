import { createSubmissionClient } from '@defra/lis-hubs-infra-core'

const service = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))

vi.mock('@defra/lis-hubs-infra-core', () => ({
  createSubmissionClient: vi.fn(() => service)
}))

const NOT_FOUND = 404
const UNAVAILABLE = 503

/**
 * @param {number} statusCode
 * @returns {Error & { statusCode: number }} as the service client throws
 */
function failure(statusCode) {
  return Object.assign(new Error(`Request failed - ${statusCode}`), {
    statusCode
  })
}

describe('CattleMoveBe4FeClient', () => {
  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllEnvs()
  })

  test('it reaches the cattle-move BE4FE with the configured API key', async () => {
    // Arrange
    vi.stubEnv('CATTLE_MOVE_API_KEY', 'test-api-key')
    vi.resetModules()

    // Act
    vi.mocked(createSubmissionClient).mockReturnValue(service)
    await import('./client.js')

    // Assert
    expect(vi.mocked(createSubmissionClient)).toHaveBeenLastCalledWith(
      expect.objectContaining({
        apiKey: 'test-api-key',
        serviceName: 'lis-be4fe-cattle-move',
        port: 8088
      })
    )
  })

  test('be4fe.get gives a not found answer as a Boom not found', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    service.get.mockRejectedValue(failure(NOT_FOUND))

    // Act
    const call = be4fe.get('data/12/345/6789/animals')

    // Assert
    await expect(call).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: NOT_FOUND }
    })
  })

  test('be4fe.get lets any other failure through', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    const error = failure(UNAVAILABLE)
    service.get.mockRejectedValue(error)

    // Act
    const call = be4fe.get('data/12/345/6789/animals')

    // Assert
    await expect(call).rejects.toBe(error)
  })

  test('be4fe.post sends the payload as the request payload', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    service.post.mockResolvedValue({ payload: { eartags: [] } })

    // Act
    const answer = await be4fe.post('data/animals/registered', {
      eartags: ['UK220002100005']
    })

    // Assert
    expect(service.post).toHaveBeenCalledWith('data/animals/registered', {
      payload: { eartags: ['UK220002100005'] }
    })
    expect(answer).toEqual({ payload: { eartags: [] } })
  })

  test('be4fe.post gives a not found answer as a Boom not found', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    service.post.mockRejectedValue(failure(NOT_FOUND))

    // Act
    const call = be4fe.post('submission/12/345/6789/ABC/properties', {})

    // Assert
    await expect(call).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: NOT_FOUND }
    })
  })

  test('holdingDataPath encodes each part of the CPH', async () => {
    // Arrange
    const { holdingDataPath } = await import('./client.js')

    // Act
    const path = holdingDataPath('12/345/6789')

    // Assert
    expect(path).toBe('data/12/345/6789')
  })
})
