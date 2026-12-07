import { getMountPath } from '@defra/lis-hubs-infra-registry'

export const MOVE_ROUTE = '/holdings/{cph*3}/cattle/move'

export const MOVEMENT_TYPE_PAGE = 'movement-type'
export const MOVEMENT_DETAILS_PAGE = 'movement-details'
export const SUBMIT_PAGE = 'submit'
export const CONFIRMATION_PAGE = 'confirmation'

/**
 * @param {string} cph
 * @returns {string} the path that starts, or continues, the keeper's
 *   movement report for the holding
 */
export function movePath(cph) {
  return getMountPath('cattle-move', 'holding', { cph })
}

/**
 * @param {string} cph
 * @param {string} submissionId
 * @param {string} page
 * @returns {string} the path of a page of a movement report
 */
export function reportPagePath(cph, submissionId, page) {
  return `${movePath(cph)}/${submissionId}/${page}`
}

/**
 * @param {string} cph
 * @returns {string} the path of the holding's overview, the hub's own page
 */
export function holdingOverviewPath(cph) {
  return `/holdings/${cph}`
}
