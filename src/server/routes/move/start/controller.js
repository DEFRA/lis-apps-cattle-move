import * as submissionClient from '#server/services/be4fe/submission.js'
import {
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'
import { holdingOf } from '../report-key.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

export const startReportController = {
  /**
   * Starts the holding's movement report in the direction, or continues its
   * unsent one: at the summary when it has animals, otherwise at Movement
   * details (RQ3).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { submissionId, animals } = await submissionClient.startReport(
      holdingOf(request)
    )
    const page = animals.length ? SUMMARY_PAGE : MOVEMENT_DETAILS_PAGE

    return h.redirect(reportPagePath({ ...request.params, submissionId }, page))
  }
}
