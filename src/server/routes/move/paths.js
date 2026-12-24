import { getMountPath } from '@defra/lis-hubs-infra-registry'

/** @import { Direction } from '#server/journeys/movement/direction.js' */

export const MOVE_ROUTE = '/holdings/{cph*3}/cattle/move/{direction}'
export const REPORT_ROUTE = `${MOVE_ROUTE}/{submissionId}`
export const ANIMAL_ROUTE = `${REPORT_ROUTE}/animals/{animalId}`

export const MOVEMENT_DETAILS_PAGE = 'movement-details'
export const CHECK_PAGE = 'check-movement-details'
export const SUMMARY_PAGE = 'movement-summary'
export const REMOVE_PAGE = 'remove'
export const SUBMIT_PAGE = 'submit'
export const CONFIRMATION_PAGE = 'confirmation'

/**
 * @typedef {object} ReportParams - the path parameters of a report page
 * @property {string} cph
 * @property {Direction} direction
 * @property {string} submissionId
 */

/**
 * @param {string} cph
 * @param {Direction} direction
 * @returns {string} the path that starts the keeper's movement report for
 *   the holding in that direction, or offers its draft to continue
 */
export function movePath(cph, direction) {
  return `${getMountPath('cattle-move', 'holding', { cph })}/${direction}`
}

/**
 * @param {ReportParams} params
 * @param {string} page
 * @returns {string} the path of a page of a movement report
 */
export function reportPagePath(params, page) {
  return `${movePath(params.cph, params.direction)}/${params.submissionId}/${page}`
}

/**
 * @param {ReportParams & { animalId?: string }} params
 * @param {string} page
 * @param {string} [animalId] - the animal, by default the one in the params
 * @returns {string} the path of a page about one animal of a movement report
 */
export function animalPagePath(params, page, animalId = params.animalId) {
  return `${movePath(params.cph, params.direction)}/${params.submissionId}/animals/${encodeURIComponent(animalId)}/${page}`
}

/**
 * @param {string} cph
 * @returns {string} the path of the holding's overview, the hub's own page
 */
export function holdingOverviewPath(cph) {
  return `/holdings/${cph}`
}
