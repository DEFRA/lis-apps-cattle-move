import * as submissionClient from '#server/services/be4fe/submission.js'
import { staleAnimalsOf } from '../animal-rules.js'
import { CONFIRMATION_PAGE, reportPagePath, SUMMARY_PAGE } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/submit/index'

export const submitPageController = {
  /**
   * Shows the declaration.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {ResponseObject} the response
   */
  handler(request, h) {
    return h.view(TEMPLATE, buildViewModel({ request }))
  }
}

export const submitPageSubmitController = {
  /**
   * Checks the animals again and sends the report only when every one
   * passes (Q28): the holding's cattle may have changed since they were
   * entered; one that fails goes back to the summary (RQ11). A report already sent never gets here (Q12). A failed send is not caught:
   * the report stays unsent and the route's error page shows (Q40).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { stale } = await staleAnimalsOf(request)

    if (stale.length) {
      return h.redirect(
        `${reportPagePath(request.params, SUMMARY_PAGE)}?recheck=1`
      )
    }

    await submissionClient.submitReport(reportOf(request))

    return h.redirect(reportPagePath(request.params, CONFIRMATION_PAGE))
  }
}
