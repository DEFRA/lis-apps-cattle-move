import { plainEarTag } from '@defra/lis-species-cattle'

import * as animalClient from '#server/services/be4fe/animal.js'
import * as dataClient from '#server/services/be4fe/data.js'
import {
  canLookUp,
  staleAnimals,
  validateMovementDetails
} from '#server/journeys/movement/movement-details.js'
import { ON_MOVEMENT } from '#server/journeys/movement/direction.js'
import { reportOf } from './report-key.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */
/** @import { HeldAnimal } from '#server/services/be4fe/animal.js' */
/** @import { FieldError, MovementDetails, StaleAnimal } from '#server/journeys/movement/movement-details.js' */

/**
 * @param {string} direction
 * @param {string[]} earTagNumbers
 * @returns {Promise<string[]>} those that are an animal nationally, in one
 *   lookup (Q42); only an on movement needs them, and there is nothing to
 *   look up for an ear tag not worth asking about
 */
async function registeredEarTagsFor(direction, earTagNumbers) {
  const toLookUp = [
    ...new Set(
      earTagNumbers.filter(canLookUp).map((earTag) => plainEarTag(earTag))
    )
  ]

  if (direction !== ON_MOVEMENT || toLookUp.length === 0) {
    return []
  }

  return dataClient.findRegisteredEarTags({ earTagNumbers: toLookUp })
}

/**
 * @param {Request} request - a request for a page of an unsent report,
 *   after demandUnsentReport
 * @param {string} [animalId] - the id the animal is saved under, when it is
 *   not the animal in the path
 * @returns {string[]} the ids of the animals already in the movement, less
 *   the animal of the page, so it is not its own duplicate
 */
export function queuedEarTagsOf(
  request,
  animalId = request.params.animalId ?? ''
) {
  const ownId = plainEarTag(animalId)

  return request.pre.report.animals
    .map((animal) => animal.animalId)
    .filter((queuedId) => plainEarTag(queuedId) !== ownId)
}

/**
 * Checks one animal against the holding's cattle, the movement's other
 * animals and, for an on movement, the national lookup. A failing client is
 * let through, so the route's error context names what is unavailable.
 * @param {Request} request - a request for Movement details
 * @param {MovementDetails} answers - trimmed
 * @param {string} [animalId] - the id the animal is saved under, when it is
 *   not the animal in the path
 * @returns {Promise<{ errors: FieldError[], holdingCattle: HoldingAnimal[] }>}
 *   the animal's errors, none when it can be saved, and the holding's
 *   cattle, which the page suggests for an off movement
 */
export async function judgeAnimal(request, answers, animalId) {
  const { cph, direction } = request.params
  const [holdingCattle, registeredEarTags] = await Promise.all([
    dataClient.getHoldingCattle({ cph }),
    registeredEarTagsFor(direction, [answers.earTagNumber])
  ])
  const errors = validateMovementDetails(answers, {
    direction,
    holdingCattle,
    registeredEarTags,
    queuedEarTags: queuedEarTagsOf(request, animalId)
  })

  return { errors, holdingCattle }
}

/**
 * Checks the report's animals again as they stand now (Q28): the holding's
 * cattle may have changed since they were entered.
 * @param {Request} request - a request for a report page
 * @returns {Promise<{ animals: HeldAnimal[], holdingCattle: HoldingAnimal[], stale: StaleAnimal[] }>}
 *   the report's animals, the holding's cattle and the animals that may not
 *   be moved now
 */
export async function staleAnimalsOf(request) {
  const { cph, direction } = request.params
  const [animals, holdingCattle] = await Promise.all([
    animalClient.getAnimals(reportOf(request)),
    dataClient.getHoldingCattle({ cph })
  ])
  const registeredEarTags = await registeredEarTagsFor(
    direction,
    animals.map(({ earTagNumber }) => earTagNumber)
  )
  const stale = staleAnimals(animals, {
    direction,
    holdingCattle,
    registeredEarTags
  })

  return { animals, holdingCattle, stale }
}
