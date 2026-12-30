import Boom from '@hapi/boom'
import Joi from 'joi'
import { withErrorContext } from '@defra/lis-infra-ui-services/errors'

import { copy } from '#server/copy/index.js'
import { DIRECTIONS } from '#server/journeys/movement/direction.js'
import {
  ANIMAL_ROUTE,
  CHECK_PAGE,
  CONFIRMATION_PAGE,
  MOVE_ROUTE,
  MOVEMENT_DETAILS_PAGE,
  REMOVE_PAGE,
  REPORT_ROUTE,
  SUBMIT_PAGE,
  SUMMARY_PAGE
} from './paths.js'
import { echoed } from './form-limits.js'
import { demandMoveAccess } from './holding-access.js'
import {
  demandAnimals,
  demandQueuedAnimal,
  demandUnsentReport
} from './report-state.js'
import {
  startReportController,
  startReportSubmitController
} from './start/controller.js'
import {
  movementDetailsController,
  movementDetailsSubmitController
} from './movement-details/controller.js'
import {
  checkMovementDetailsController,
  checkMovementDetailsSubmitController
} from './check-movement-details/controller.js'
import {
  movementSummaryController,
  movementSummarySubmitController
} from './movement-summary/controller.js'
import {
  removeAnimalController,
  removeAnimalSubmitController
} from './remove-animal/controller.js'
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

const direction = Joi.string()
  .valid(...DIRECTIONS)
  .required()

// An animal of a report is saved under its ear tag, in capitals with no
// spaces
const animalId = Joi.string()
  .pattern(/^[0-9A-Z]{1,20}$/i)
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
  params: Joi.object({ cph, direction }),
  failAction: failValidation
}

const submissionParams = {
  params: Joi.object({ cph, direction, submissionId }),
  failAction: failValidation
}

const animalParams = {
  params: Joi.object({ cph, direction, submissionId, animalId }),
  failAction: failValidation
}

// Every page of a report but its confirmation closes once it is sent
const reportPre = [
  { method: demandMoveAccess },
  { method: demandUnsentReport, assign: 'report' }
]

const checkPagePre = [...reportPre, { method: demandAnimals }]

// A saved animal's pages go to the summary once it is removed
const animalPre = [...reportPre, { method: demandQueuedAnimal }]

// The check page's and the declaration's forms carry their token and
// nothing else
const submitPayload = Joi.object({}).options({ stripUnknown: true })

// Too long to show is no answer, as nothing chosen is
const startOrContinuePayload = Joi.object({
  startOrContinue: Joi.string().allow('').default('').custom(echoed)
}).options({ stripUnknown: true })

// One animal's answers; a field sent twice is a bad request
const movementDetailsPayload = Joi.object({
  earTagNumber: Joi.string().allow('').default(''),
  movementDate: Joi.string().allow('').default('')
}).options({ stripUnknown: true })

// The summary's "Add more animals"; one too long to show is no answer
const summaryPayload = Joi.object({
  addAnother: Joi.string().allow('').default('').custom(echoed)
}).options({ stripUnknown: true })

/**
 * @param {string} path
 * @param {object} controller - the page's GET controller
 * @param {object} submitController - the page's POST controller
 * @param {object} payload - the page's form validation
 * @param {object[]} [pre] - what the page needs before it opens
 * @param {object} [params] - the page's path validation
 * @returns {object[]} the page's GET and POST routes
 */
function pageRoutes(
  path,
  controller,
  submitController,
  payload,
  pre = reportPre,
  params = submissionParams
) {
  return [
    {
      method: 'GET',
      path,
      ...controller,
      options: {
        validate: params,
        pre
      }
    },
    {
      method: 'POST',
      path,
      ...submitController,
      options: {
        validate: { ...params, payload },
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
  {
    method: 'POST',
    path: MOVE_ROUTE,
    ...startReportSubmitController,
    options: {
      validate: { ...holdingParams, payload: startOrContinuePayload },
      pre: [{ method: demandMoveAccess }]
    }
  },
  ...pageRoutes(
    `${REPORT_ROUTE}/${MOVEMENT_DETAILS_PAGE}`,
    movementDetailsController,
    movementDetailsSubmitController,
    movementDetailsPayload
  ),
  ...pageRoutes(
    `${ANIMAL_ROUTE}/${MOVEMENT_DETAILS_PAGE}`,
    movementDetailsController,
    movementDetailsSubmitController,
    movementDetailsPayload,
    animalPre,
    animalParams
  ),
  ...pageRoutes(
    `${ANIMAL_ROUTE}/${CHECK_PAGE}`,
    checkMovementDetailsController,
    checkMovementDetailsSubmitController,
    submitPayload,
    animalPre,
    animalParams
  ),
  ...pageRoutes(
    `${ANIMAL_ROUTE}/${REMOVE_PAGE}`,
    removeAnimalController,
    removeAnimalSubmitController,
    submitPayload,
    animalPre,
    animalParams
  ),
  // Not demandAnimals: with none the summary says so (LREG-1117 RQ12)
  ...pageRoutes(
    `${REPORT_ROUTE}/${SUMMARY_PAGE}`,
    movementSummaryController,
    movementSummarySubmitController,
    summaryPayload
  ),
  ...pageRoutes(
    `${REPORT_ROUTE}/${SUBMIT_PAGE}`,
    submitPageController,
    submitPageSubmitController,
    submitPayload,
    checkPagePre
  ),
  {
    method: 'GET',
    path: `${REPORT_ROUTE}/${CONFIRMATION_PAGE}`,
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
      // LRS-2500 Cattle movements
      server.route(withErrorContext(copy('LRS-2500'), routes))
    }
  }
}
