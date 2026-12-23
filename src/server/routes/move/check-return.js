/*
 * A page reached from a check page or the summary carries where to go back
 * to as one fixed word in the query, never a URL, so it cannot send the user
 * off the service: check (the animal's check page), summary (the summary,
 * through the check page), summary-check (the check page reached from the
 * summary, after a Change link).
 */
/** @import { Request } from '@hapi/hapi' */
import { animalPagePath, CHECK_PAGE, MOVEMENT_DETAILS_PAGE } from './paths.js'

const RETURN_TO_CHECK = 'check'
const RETURN_TO_SUMMARY = 'summary'
const RETURN_TO_SUMMARY_CHECK = 'summary-check'
const RETURN_WORDS = new Set([
  RETURN_TO_CHECK,
  RETURN_TO_SUMMARY,
  RETURN_TO_SUMMARY_CHECK
])

/**
 * @param {Request} request
 * @returns {'check' | 'summary' | 'summary-check' | undefined} where the
 *   page returns to; any other value is none
 */
export function returnOf(request) {
  const word = request.query?.return

  return RETURN_WORDS.has(word) ? word : undefined
}

/**
 * @param {Request} request
 * @param {string} path
 * @returns {string} the path, still marked with where to return to when the
 *   request was
 */
export function keepReturn(request, path) {
  const word = returnOf(request)

  return word ? `${path}?return=${word}` : path
}

/**
 * @param {Request} request
 * @param {string} [animalId] - the animal, by default the one in the path
 * @returns {string} the animal's check page, still returning to the summary
 *   when the request came from there
 */
export function checkPagePath(request, animalId = request.params.animalId) {
  const path = animalPagePath(request.params, CHECK_PAGE, animalId)
  const word = returnOf(request)

  return word === RETURN_TO_SUMMARY || word === RETURN_TO_SUMMARY_CHECK
    ? `${path}?return=${RETURN_TO_SUMMARY}`
    : path
}

/**
 * @param {Request} request - a request for the animal's check page
 * @param {string} field - the answer to change, the id of its field
 * @returns {string} the animal's Movement details at the field, marked to
 *   return to the check page, and from there to the summary when the check
 *   page was reached from it
 */
export function changePath(request, field) {
  const word =
    returnOf(request) === RETURN_TO_SUMMARY
      ? RETURN_TO_SUMMARY_CHECK
      : RETURN_TO_CHECK

  return `${animalPagePath(request.params, MOVEMENT_DETAILS_PAGE)}?return=${word}#${field}`
}

/**
 * @param {Request} request
 * @returns {boolean} true when the page was reached from a Change link on
 *   a check page
 */
export function isReturningToCheck(request) {
  const word = returnOf(request)

  return word === RETURN_TO_CHECK || word === RETURN_TO_SUMMARY_CHECK
}
