import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import { movementTypeSchema } from '#server/journeys/movement/movement-type.js'
import { CHECK_PAGE, isReturningToCheck, keepReturn } from '../check-return.js'
import { MOVEMENT_DETAILS_PAGE, reportPagePath } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel, formValuesFrom } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/movement-type/index'

/**
 * @param {Request} request
 * @param {boolean} isUnchanged - whether the type posted is the one saved
 * @returns {string} the path to redirect to: back to the check page after a
 *   Change link that left the type as it was, otherwise movement details,
 *   where the animals kept are checked against the type (Q26)
 */
function pathAfterAnswer(request, isUnchanged) {
  const { cph, submissionId } = request.params

  if (isReturningToCheck(request) && isUnchanged) {
    return reportPagePath(cph, submissionId, CHECK_PAGE)
  }

  return keepReturn(
    request,
    reportPagePath(cph, submissionId, MOVEMENT_DETAILS_PAGE)
  )
}

export const movementTypeController = {
  /**
   * Handles the request and returns the response.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {ResponseObject} the response
   */
  handler(request, h) {
    return h.view(
      TEMPLATE,
      buildViewModel({
        request,
        values: formValuesFrom(request.pre.report)
      })
    )
  }
}

export const movementTypeSubmitController = {
  /**
   * Handles the request and returns the response.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const values = formValuesFrom(request.payload)
    const { error, value } = movementTypeSchema.validate(values, {
      abortEarly: false
    })

    if (error) {
      const errors = error.details.map((detail) => ({
        field: String(detail.path[0]),
        code: detail.message
      }))

      return h
        .view(TEMPLATE, buildViewModel({ request, values, errors }))
        .code(statusCodes.badRequest)
    }

    const { movementType } = value
    const isUnchanged = movementType === request.pre.report.movementType

    if (!isUnchanged) {
      await submissionClient.saveMovementType({
        ...reportOf(request),
        movementType
      })
    }

    return h.redirect(pathAfterAnswer(request, isUnchanged))
  }
}
