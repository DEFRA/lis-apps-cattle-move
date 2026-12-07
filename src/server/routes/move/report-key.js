/** @import { Request } from '@hapi/hapi' */
/** @import { HoldingKey, ReportKey } from '#server/services/temporary-be4fe/store.js' */

/**
 * @param {Request} request
 * @returns {HoldingKey} the holding in the path
 */
export function holdingOf(request) {
  return { cph: request.params.cph }
}

/**
 * @param {Request} request
 * @returns {ReportKey} the holding's movement report in the path
 */
export function reportOf(request) {
  return {
    ...holdingOf(request),
    submissionId: request.params.submissionId
  }
}
