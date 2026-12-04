/** @import { Server } from '@hapi/hapi' */
import { withErrorContext } from '@defra/lis-infra-ui-services/errors'

import { homeController } from './controller.js'

export const home = {
  plugin: {
    name: 'home',
    /**
     * Registers the home route.
     * @param {Server} server - The Hapi server
     */
    register(server) {
      server.route(
        withErrorContext('Cattle movements', [
          {
            method: 'GET',
            path: '/holdings/{cph*3}/cattle/move',
            ...homeController
          }
        ])
      )
    }
  }
}
