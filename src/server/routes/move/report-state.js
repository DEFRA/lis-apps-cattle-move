import { plainEarTag } from '@defra/lis-species-cattle'

import * as submissionClient from '#server/services/be4fe/submission.js'
import {
  CONFIRMATION_PAGE,
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from './paths.js'
import { reportOf } from './report-key.js'

/** @import { Request, ResponseToolkit } from '@hapi/hapi' */

/**
 * A movement report that has been sent is finished: none of its pages but
 * its confirmation opens, so Back after sending cannot change what will
 * never be sent again.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {Promise<object>} the report, for a report not yet sent,
 *   otherwise a redirect to its confirmation, taking over the response
 * @throws {Error} not found, for a report the holding does not have
 */
export async function demandUnsentReport(request, h) {
  const report = await submissionClient.getSubmission(reportOf(request))

  if (report.status !== submissionClient.SUBMITTED_STATUS) {
    return report
  }

  return h
    .redirect(reportPagePath(request.params, CONFIRMATION_PAGE))
    .takeover()
}

/**
 * A page that plays back the report's animals opens only once there is one;
 * until then the report goes to Movement details, with no message (Q4,
 * RQ3). Follows demandUnsentReport, whose report it reads.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {symbol | object} h.continue when the report has an animal,
 *   otherwise a redirect to Movement details, taking over the response
 */
export function demandAnimals(request, h) {
  if (request.pre.report.animals?.length) {
    return h.continue
  }

  return h
    .redirect(reportPagePath(request.params, MOVEMENT_DETAILS_PAGE))
    .takeover()
}

/**
 * A page for one saved animal opens only while the report holds it; an
 * animal since removed, as with Back or a bookmark, goes to the summary
 * with no message (LREG-1120 BQ1), as its removal prompt does. Follows
 * demandUnsentReport, whose report it reads.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {symbol | object} h.continue when the report holds the animal,
 *   otherwise a redirect to the summary, taking over the response
 */
export function demandQueuedAnimal(request, h) {
  const animalId = plainEarTag(request.params.animalId)
  const queued = (request.pre.report.animals ?? []).some(
    (animal) => animal.animalId === animalId
  )

  if (queued) {
    return h.continue
  }

  return h.redirect(reportPagePath(request.params, SUMMARY_PAGE)).takeover()
}
