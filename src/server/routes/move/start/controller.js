import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import { MOVEMENT_TYPE_PAGE, reportPagePath } from '../paths.js'
import { holdingOf } from '../report-key.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

export const startReportController = {
  /**
   * Starts the holding's movement report, or continues its unsent one, at
   * its first page (Q41).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { cph } = request.params
    const { submissionId } = await submissionClient.startReport(
      holdingOf(request)
    )

    return h.redirect(reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE))
  }
}
