import { plainEarTag } from '@defra/lis-species-cattle'

/** @import { Request } from '@hapi/hapi' */
/** @import { AnimalKey, MovementKey, ReportKey } from '#server/services/be4fe/client.js' */

/**
 * @param {Request} request
 * @returns {MovementKey} the holding and the direction in the path
 */
export function holdingOf(request) {
  return { cph: request.params.cph, direction: request.params.direction }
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

/**
 * @param {Request} request
 * @returns {AnimalKey} the animal of the movement report in the path, by the
 *   id it is saved under however the address spells it
 */
export function animalOf(request) {
  return {
    ...reportOf(request),
    animalId: plainEarTag(request.params.animalId)
  }
}
