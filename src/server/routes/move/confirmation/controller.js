import * as submissionClient from '#server/services/be4fe/submission.js'
import { MOVEMENT_DETAILS_PAGE, reportPagePath } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/confirmation/index'

export const confirmationController = {
  /**
   * Confirms a sent report, at its address for as long as it is held (Q31).
   * A report not yet sent has nothing to confirm and goes to Movement
   * details, as every page opened without the data it needs (Q4, RQ3); an
   * id the holding does not have in that direction is not found.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { status, animals } = await submissionClient.getSubmission(
      reportOf(request)
    )

    if (status !== submissionClient.SUBMITTED_STATUS) {
      return h.redirect(reportPagePath(request.params, MOVEMENT_DETAILS_PAGE))
    }

    return h.view(
      TEMPLATE,
      buildViewModel({ request, animalCount: animals.length })
    )
  }
}
