/*
 * A Change link on the check page opens a page marked to return there. The
 * mark is one fixed word in the query, never a URL, so it cannot send the
 * user off the service.
 */
/** @import { Request } from '@hapi/hapi' */
import { reportPagePath } from './paths.js'

export const CHECK_PAGE = 'check-movement-details'
const RETURN_TO_CHECK = 'check'

/**
 * @param {Request} request
 * @returns {boolean} true when the page was reached from a Change link on
 *   the check page
 */
export function isReturningToCheck(request) {
  return request.query?.return === RETURN_TO_CHECK
}

/**
 * @param {string} path
 * @returns {string} the path, marked as reached from the check page
 */
export function withReturnToCheck(path) {
  return `${path}?return=${RETURN_TO_CHECK}`
}

/**
 * @param {Request} request
 * @param {string} path
 * @returns {string} the path, still marked as reached from the check page
 *   when the request was
 */
export function keepReturn(request, path) {
  return isReturningToCheck(request) ? withReturnToCheck(path) : path
}

/**
 * @param {Request} request
 * @param {string} previousPath - the previous page in the journey
 * @returns {string} the check page after a Change link, otherwise the
 *   previous page
 */
export function backLinkPath(request, previousPath) {
  const { cph, submissionId } = request.params

  return isReturningToCheck(request)
    ? reportPagePath(cph, submissionId, CHECK_PAGE)
    : previousPath
}
