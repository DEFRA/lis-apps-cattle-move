import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import { MOVEMENT_TYPE_PAGE, reportPagePath } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/confirmation/index'

export const confirmationController = {
  /**
   * Confirms a sent report, at its address for as long as it is held (Q31).
   * A report not yet sent has nothing to confirm and goes to "Select movement
   * type", as every page opened without the data it needs (Q4, Q47); an id
   * the holding does not have is not found (Q41).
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
      const { cph, submissionId } = request.params
      return h.redirect(reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE))
    }

    return h.view(
      TEMPLATE,
      buildViewModel({ request, animalCount: animals.length })
    )
  }
}
