import * as animalClient from '#server/services/temporary-be4fe/animal.js'
import * as dataClient from '#server/services/temporary-be4fe/data.js'
import {
  earTagsToLookUp,
  validateMovementDetails
} from '#server/journeys/movement/movement-details.js'
import { ON_MOVEMENT } from '#server/journeys/movement/movement-type.js'
import { withReturnToCheck } from './check-return.js'
import { MOVEMENT_DETAILS_PAGE, reportPagePath } from './paths.js'
import { reportOf } from './report-key.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HoldingAnimal } from '#server/services/temporary-be4fe/holdings.js' */
/** @import { Row, RowError } from '#server/journeys/movement/movement-details.js' */

/**
 * @param {string} movementType
 * @param {Row[]} rows
 * @returns {Promise<string[]>} the rows' ear tags that are an animal
 *   nationally, in one lookup (Q42); only an on movement needs them, and
 *   there is nothing to look up for rows with no ear tag worth asking about
 */
async function registeredEarTagsFor(movementType, rows) {
  const earTagNumbers = earTagsToLookUp(rows)

  if (movementType !== ON_MOVEMENT || earTagNumbers.length === 0) {
    return []
  }

  return dataClient.findRegisteredEarTags({ earTagNumbers })
}

/**
 * Checks the animals of a movement against the holding's cattle and, for an
 * on movement, the national lookup. A failing client is let through, so the
 * route's error context names what is unavailable.
 * @param {{ cph: string, movementType: string, rows: Row[] }} movement
 * @returns {Promise<{ errors: RowError[], holdingCattle: HoldingAnimal[] }>}
 *   the rows' errors, none when they can be saved, and the holding's cattle,
 *   which the page suggests for an off movement
 */
export async function judgeRows({ cph, movementType, rows }) {
  const [holdingCattle, registeredEarTags] = await Promise.all([
    dataClient.getHoldingCattle({ cph }),
    registeredEarTagsFor(movementType, rows)
  ])
  const errors = validateMovementDetails(rows, {
    movementType,
    holdingCattle,
    registeredEarTags
  })

  return { errors, holdingCattle }
}

/**
 * Checks the report's animals again as they stand now (Q28): the movement
 * type or the holding's cattle may have changed since they were entered.
 * @param {Request} request - a request for a report page, with the report
 *   in its pre
 * @returns {Promise<string | undefined>} where to send the keeper to put the
 *   animals right, or nothing when every animal passes
 */
export async function recheckAnimals(request) {
  const { cph, submissionId } = request.params
  // The report names its animals by id only; their rows are the animals'
  const animals = await animalClient.getAnimals(reportOf(request))
  const { errors } = await judgeRows({
    cph,
    movementType: request.pre.report.movementType,
    rows: animals.map(({ earTagNumber, movementDate }) => ({
      earTagNumber,
      movementDate
    }))
  })

  if (errors.length === 0) {
    return undefined
  }

  const detailsPath = withReturnToCheck(
    reportPagePath(cph, submissionId, MOVEMENT_DETAILS_PAGE)
  )

  return `${detailsPath}&recheck=1`
}
