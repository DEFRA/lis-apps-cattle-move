import Boom from '@hapi/boom'
import Joi from 'joi'
import { withErrorContext } from '@defra/lis-infra-ui-services/errors'

import {
  CONFIRMATION_PAGE,
  MOVE_ROUTE,
  MOVEMENT_DETAILS_PAGE,
  MOVEMENT_TYPE_PAGE,
  SUBMIT_PAGE
} from './paths.js'
import { CHECK_PAGE } from './check-return.js'
import { echoed } from './form-limits.js'
import { demandMoveAccess } from './holding-access.js'
import {
  demandAnimals,
  demandMovementType,
  demandUnsentReport
} from './report-state.js'
import { startReportController } from './start/controller.js'
import {
  movementTypeController,
  movementTypeSubmitController
} from './movement-type/controller.js'
import {
  movementDetailsController,
  movementDetailsSubmitController
} from './movement-details/controller.js'
import {
  checkMovementDetailsController,
  checkMovementDetailsSubmitController
} from './check-movement-details/controller.js'
import {
  submitPageController,
  submitPageSubmitController
} from './submit/controller.js'
import { confirmationController } from './confirmation/controller.js'

/** @import { Server } from '@hapi/hapi' */

const cph = Joi.string()
  .pattern(/^\d{2}\/\d{3}\/\d{4}$/)
  .required()

// The BE4FE's submission id: three groups of three Crockford base32
// characters, which it reads case-insensitively
const submissionId = Joi.string()
  .pattern(
    /^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$/i
  )
  .required()

/**
 * A malformed path parameter is a page that does not exist; a malformed
 * form post (a field sent twice) is a bad request.
 * @param {object} _request
 * @param {object} _h
 * @param {Error & { output?: object }} error
 * @returns {never}
 */
function failValidation(_request, _h, error) {
  if (error.output?.payload?.validation?.source === 'payload') {
    throw Boom.badRequest()
  }

  throw Boom.notFound()
}

const holdingParams = {
  params: Joi.object({ cph }),
  failAction: failValidation
}

const submissionParams = {
  params: Joi.object({ cph, submissionId }),
  failAction: failValidation
}

// An answer too long to show again is taken as not given, so its page asks
// for it again
const formField = Joi.string().allow('').default('').custom(echoed)

const movementTypePayload = Joi.object({
  movementType: formField
}).options({ stripUnknown: true })

// One entry per animal row; a form sends a lone row's fields as strings.
// No cap on the rows (Q42)
const rowField = Joi.array().items(Joi.string().allow('')).single().default([])

const movementDetailsPayload = Joi.object({
  earTagNumber: rowField,
  movementDate: rowField,
  action: Joi.string()
    .pattern(/^(continue|add|remove-[1-9]\d{0,3})$/)
    .default('continue')
}).options({ stripUnknown: true })

// Remove names an animal by its id, its ear tag without spaces; no remove is
// Continue
const checkMovementDetailsPayload = Joi.object({
  remove: Joi.string().pattern(/^[0-9A-Z]{1,20}$/i)
}).options({ stripUnknown: true })

// Every page of a report but its confirmation closes once it is sent
const reportPre = [
  { method: demandMoveAccess },
  { method: demandUnsentReport, assign: 'report' }
]

const animalPagePre = [...reportPre, { method: demandMovementType }]

const checkPagePre = [...animalPagePre, { method: demandAnimals }]

// The declaration's form carries its token and nothing else
const submitPayload = Joi.object({}).options({ stripUnknown: true })

/**
 * @param {string} path
 * @param {object} controller - the page's GET controller
 * @param {object} submitController - the page's POST controller
 * @param {object} payload - the page's form validation
 * @param {object[]} [pre] - what the page needs before it opens
 * @returns {object[]} the page's GET and POST routes
 */
function pageRoutes(
  path,
  controller,
  submitController,
  payload,
  pre = reportPre
) {
  return [
    {
      method: 'GET',
      path,
      ...controller,
      options: {
        validate: submissionParams,
        pre
      }
    },
    {
      method: 'POST',
      path,
      ...submitController,
      options: {
        validate: { ...submissionParams, payload },
        pre
      }
    }
  ]
}

const routes = [
  {
    method: 'GET',
    path: MOVE_ROUTE,
    ...startReportController,
    options: {
      validate: holdingParams,
      pre: [{ method: demandMoveAccess }]
    }
  },
  ...pageRoutes(
    `${MOVE_ROUTE}/{submissionId}/${MOVEMENT_TYPE_PAGE}`,
    movementTypeController,
    movementTypeSubmitController,
    movementTypePayload
  ),
  ...pageRoutes(
    `${MOVE_ROUTE}/{submissionId}/${MOVEMENT_DETAILS_PAGE}`,
    movementDetailsController,
    movementDetailsSubmitController,
    movementDetailsPayload,
    animalPagePre
  ),
  ...pageRoutes(
    `${MOVE_ROUTE}/{submissionId}/${CHECK_PAGE}`,
    checkMovementDetailsController,
    checkMovementDetailsSubmitController,
    checkMovementDetailsPayload,
    checkPagePre
  ),
  ...pageRoutes(
    `${MOVE_ROUTE}/{submissionId}/${SUBMIT_PAGE}`,
    submitPageController,
    submitPageSubmitController,
    submitPayload,
    checkPagePre
  ),
  {
    method: 'GET',
    path: `${MOVE_ROUTE}/{submissionId}/${CONFIRMATION_PAGE}`,
    ...confirmationController,
    options: {
      validate: submissionParams,
      pre: [{ method: demandMoveAccess }]
    }
  }
]

export const move = {
  plugin: {
    name: 'move',
    /**
     * Registers the routes with the server.
     *
     * @param {Server} server - the Hapi server
     */
    register(server) {
      // A failure on any of them names what is unavailable
      server.route(withErrorContext('Cattle movements', routes))
    }
  }
}
