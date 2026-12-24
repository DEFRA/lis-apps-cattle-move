import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import * as submissionClient from '#server/services/be4fe/submission.js'
import {
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'
import { holdingOf } from '../report-key.js'
import { buildViewModel, CONTINUE_DRAFT, START_NEW } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/start/index'

/**
 * Replaces any draft the user has on the holding in the direction with an
 * empty one. The other direction's draft is left as it is.
 * @param {Request} request - the Hapi request
 * @param {ResponseToolkit} h - the Hapi response toolkit
 * @returns {Promise<ResponseObject>} a redirect to its Movement details
 */
async function startNew(request, h) {
  const { submissionId } = await submissionClient.startNewReport(
    holdingOf(request)
  )

  return h.redirect(
    reportPagePath({ ...request.params, submissionId }, MOVEMENT_DETAILS_PAGE)
  )
}

/**
 * @param {{ animals: object[] } | null} draft
 * @returns {boolean} whether there is anything saved to continue
 */
function hasSavedAnimal(draft) {
  return draft !== null && draft.animals.length > 0
}

export const startReportController = {
  /**
   * Asks whether to start again or continue the direction's draft when it
   * has a saved animal, otherwise starts a new one (LREG-1075 RQ19, DQ3).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const draft = await submissionClient.getDraftReport(holdingOf(request))

    if (!hasSavedAnimal(draft)) {
      return startNew(request, h)
    }

    return h.view(TEMPLATE, buildViewModel({ request, draft }))
  }
}

export const startReportSubmitController = {
  /**
   * Starts a new report, or continues the draft at its summary.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { startOrContinue } = request.payload

    if (startOrContinue === START_NEW) {
      return startNew(request, h)
    }

    const draft = await submissionClient.getDraftReport(holdingOf(request))

    // Sent or replaced, in another tab say, since the page was shown
    if (!hasSavedAnimal(draft)) {
      return startNew(request, h)
    }

    if (startOrContinue === CONTINUE_DRAFT) {
      const { submissionId } = draft

      return h.redirect(
        reportPagePath({ ...request.params, submissionId }, SUMMARY_PAGE)
      )
    }

    return h
      .view(
        TEMPLATE,
        buildViewModel({
          request,
          draft,
          errors: [{ field: 'startOrContinue', code: 'required' }]
        })
      )
      .code(statusCodes.badRequest)
  }
}
