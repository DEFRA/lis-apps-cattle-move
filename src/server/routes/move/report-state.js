import * as submissionClient from '#server/services/temporary-be4fe/submission.js'
import {
  CONFIRMATION_PAGE,
  MOVEMENT_TYPE_PAGE,
  reportPagePath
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
  const { cph, submissionId } = request.params
  const report = await submissionClient.getSubmission(reportOf(request))

  if (report.status !== submissionClient.SUBMITTED_STATUS) {
    return report
  }

  return h
    .redirect(reportPagePath(cph, submissionId, CONFIRMATION_PAGE))
    .takeover()
}

/**
 * A page that needs the movement type opens only once it is chosen; until
 * then the report goes back to its first page, with no message (Q4).
 * Follows demandUnsentReport, whose report it reads.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {symbol | object} h.continue when the type is chosen, otherwise
 *   a redirect to the movement type page, taking over the response
 */
export function demandMovementType(request, h) {
  const { cph, submissionId } = request.params

  if (request.pre.report.movementType) {
    return h.continue
  }

  return h
    .redirect(reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE))
    .takeover()
}

/**
 * The check page plays back the report's animals, so it opens only once
 * there is one; until then the report goes back to its first page, with no
 * message (Q4). Follows demandUnsentReport, whose report it reads.
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @returns {symbol | object} h.continue when the report has an animal,
 *   otherwise a redirect to the movement type page, taking over the response
 */
export function demandAnimals(request, h) {
  const { cph, submissionId } = request.params

  if (request.pre.report.animals?.length) {
    return h.continue
  }

  return h
    .redirect(reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE))
    .takeover()
}
