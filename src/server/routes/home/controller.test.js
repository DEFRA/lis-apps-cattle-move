import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { spokeAuth } from '#test-helpers/spoke-auth.js'
import { createServer } from '#server/server.js'
import { homeController } from './controller.js'

function createUser(
  statements = [
    {
      role: 'lis-role-cattle-move-read',
      cphs: '*',
      permissions: ['lis-perm-cattle-move-read']
    }
  ]
) {
  return {
    sub: 'test-user',
    email: 'test.user@example.com',
    firstName: 'Test',
    lastName: 'User',
    statements,
    serviceId: 'test-service'
  }
}

describe('#homeController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should provide expected response', async () => {
    const request = {
      method: 'GET',
      url: '/holdings/22/001/0001/cattle/move'
    }

    const user = createUser()
    request.auth = spokeAuth(user)

    const { result, statusCode } = await server.inject(request)

    expect(result).toEqual(expect.stringContaining('Move for Cattle'))
    expect(result).toEqual(expect.stringContaining('Livestock Information'))
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should reject a request without a hub service token', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/holdings/22/001/0001/cattle/move'
    })

    expect(statusCode).toBe(statusCodes.unauthorized)
    expect(result).toEqual({ message: 'Service authentication required' })
  })

  test('Should return forbidden when the user lacks the cattle move permission', async () => {
    const user = createUser([
      {
        role: 'lis-role-cattle-read',
        cphs: '*',
        permissions: ['lis-perm-cattle-read']
      }
    ])
    const { statusCode, result } = await server.inject({
      method: 'GET',
      url: '/holdings/22/001/0001/cattle/move',
      auth: spokeAuth(user)
    })

    expect(statusCode).toBe(statusCodes.forbidden)
    expect(result).toEqual(
      expect.stringContaining('Sorry, you are not authorised to view this page')
    )
  })

  test('shows the generic error page naming Cattle movements when the page cannot render', async () => {
    vi.spyOn(homeController, 'handler').mockImplementation(() => {
      throw new Error('render failed')
    })
    const failingServer = await createServer()
    await failingServer.initialize()

    try {
      const { result, statusCode } = await failingServer.inject({
        method: 'GET',
        url: '/holdings/22/001/0001/cattle/move',
        auth: spokeAuth(createUser())
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
      expect(result).toEqual(
        expect.stringContaining('Cattle movements are currently unavailable.')
      )
    } finally {
      vi.restoreAllMocks()
      await failingServer.stop({ timeout: 0 })
    }
  })

  test.each([
    [{ firstName: 'Ada', lastName: 'Lovelace' }, 'Ada Lovelace'],
    [{ sub: 'subject-123' }, 'subject-123'],
    [{}, 'Authenticated user']
  ])('uses the available signed-in identity', (user, signedInAs) => {
    const view = vi.fn()

    homeController.handler(
      {
        auth: { credentials: { user } },
        params: { cph: '22/001/0001' }
      },
      { view }
    )

    expect(view).toHaveBeenCalledWith(
      'home/index',
      expect.objectContaining({ signedInAs })
    )
  })
})
