import { createSubmissionClient } from '@defra/lis-hubs-infra-core'

const services = vi.hoisted(() => ({
  off: { get: vi.fn(), post: vi.fn() },
  on: { get: vi.fn(), post: vi.fn() }
}))

vi.mock('@defra/lis-hubs-infra-core', () => ({
  createSubmissionClient: vi.fn(({ pathPrefix }) => services[pathPrefix])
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

  test('it reaches the cattle-move BE4FE with one client per direction, each with the same service options', async () => {
    // Arrange
    vi.stubEnv('CATTLE_MOVE_API_KEY', 'test-api-key')
    vi.resetModules()

    // Act
    await import('./client.js')

    // Assert
    const calls = vi.mocked(createSubmissionClient).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0][0]).toEqual(
      expect.objectContaining({
        apiKey: 'test-api-key',
        serviceName: 'lis-be4fe-cattle-move',
        port: 8088,
        pathPrefix: 'off'
      })
    )
    const { pathPrefix: _off, ...offOptions } = calls[0][0]
    const { pathPrefix: onPrefix, ...onOptions } = calls[1][0]
    expect(onPrefix).toBe('on')
    expect(onOptions).toEqual(offOptions)
  })

  test.each(['off', 'on'])(
    'submissionsFor(%j) gives the client of that direction',
    async (direction) => {
      // Arrange
      const { submissionsFor } = await import('./client.js')

      // Act
      const client = submissionsFor(direction)

      // Assert
      expect(client).toBe(services[direction])
    }
  )

  test.each(['sideways', 'constructor', '', undefined])(
    'submissionsFor(%j) is not found',
    async (direction) => {
      // Arrange
      const { submissionsFor } = await import('./client.js')

      // Act
      const call = () => submissionsFor(direction)

      // Assert
      expect(call).toThrow(
        expect.objectContaining({
          isBoom: true,
          output: expect.objectContaining({ statusCode: NOT_FOUND })
        })
      )
    }
  )

  test('be4fe.get uses a plain verb and gives a not found answer as a Boom not found', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    services.off.get.mockRejectedValue(failure(NOT_FOUND))

    // Act
    const call = be4fe.get('data/12/345/6789/animals')

    // Assert
    await expect(call).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: NOT_FOUND }
    })
    expect(services.off.get).toHaveBeenCalledWith('data/12/345/6789/animals')
  })

  test('be4fe.get lets any other failure through', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    const error = failure(UNAVAILABLE)
    services.off.get.mockRejectedValue(error)

    // Act
    const call = be4fe.get('data/12/345/6789/animals')

    // Assert
    await expect(call).rejects.toBe(error)
  })

  test('be4fe.post sends the payload as the request payload through a plain verb', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    services.off.post.mockResolvedValue({ payload: { eartags: [] } })

    // Act
    const answer = await be4fe.post('data/animals/registered', {
      eartags: ['UK220002100005']
    })

    // Assert
    expect(services.off.post).toHaveBeenCalledWith('data/animals/registered', {
      payload: { eartags: ['UK220002100005'] }
    })
    expect(answer).toEqual({ payload: { eartags: [] } })
  })

  test('be4fe.post gives a not found answer as a Boom not found', async () => {
    // Arrange
    const { be4fe } = await import('./client.js')
    services.off.post.mockRejectedValue(failure(NOT_FOUND))

    // Act
    const call = be4fe.post('data/animals/registered', {})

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
