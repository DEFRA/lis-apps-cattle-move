import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import { recheckAnimals } from '../animal-rules.js'
import { CONFIRMATION_PAGE, reportPagePath } from '../paths.js'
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
   * passes (Q28): the type may have changed since the check page, or the
   * holding's cattle. A report already sent never gets here (Q12). A failed send is not caught:
   * the report stays unsent and the route's error page shows (Q40).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { cph, submissionId } = request.params
    const recheckPath = await recheckAnimals(request)

    if (recheckPath) {
      return h.redirect(recheckPath)
    }

    await submissionClient.submitReport(reportOf(request))

    return h.redirect(reportPagePath(cph, submissionId, CONFIRMATION_PAGE))
  }
}
