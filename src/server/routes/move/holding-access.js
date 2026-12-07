/** @import { Request, ResponseToolkit } from '@hapi/hapi' */
import Boom from '@hapi/boom'
import {
  PERMISSIONS,
  hasPermission
} from '@defra/lis-hubs-infra-access/authorization'

import { isFromBackOffice } from '#server/common/helpers/hub.js'

// Admin is listed alongside write because a role may grant move admin
// without move write.
const MOVE_PERMISSIONS = [
  PERMISSIONS.cattleMoveWrite,
  PERMISSIONS.cattleMoveAdmin
]

/**
 * Only a keeper granted reporting cattle movements on the CPH in the path,
 * in the front office, may report one on that holding.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {symbol | Boom.Boom} h.continue when access is allowed, otherwise a 404
 */
export function demandMoveAccess(request, h) {
  const { cph } = request.params
  const { user } = request.auth.credentials

  if (
    !isFromBackOffice(request) &&
    MOVE_PERMISSIONS.some((permission) =>
      hasPermission(user, { permission, cph })
    )
  ) {
    return h.continue
  }

  // Not found rather than forbidden, so a holding's existence isn't
  // confirmed to someone not entitled to it.
  return Boom.notFound()
}
