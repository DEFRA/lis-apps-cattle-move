import { plainEarTag } from '@defra/lis-species-cattle'
import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import * as animalClient from '#server/services/be4fe/animal.js'
import * as dataClient from '#server/services/be4fe/data.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { judgeAnimal } from '../animal-rules.js'
import { checkPagePath } from '../check-return.js'
import { animalOf, reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */
/** @import { MovementDetails } from '#server/journeys/movement/movement-details.js' */

const TEMPLATE = 'move/movement-details/index'

/** @type {MovementDetails} */
const BLANK = { earTagNumber: '', movementDate: '' }

/**
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @param {MovementDetails} values
 * @param {object} [judged] - the errors and the holding's cattle, when the
 *   values have been judged
 * @returns {Promise<ResponseObject>} the page showing the values
 */
async function showPage(request, h, values, judged) {
  const { cph, direction } = request.params
  // Only an off movement suggests the holding's cattle or says it has none
  const holdingCattle =
    judged?.holdingCattle ??
    (direction === OFF_MOVEMENT
      ? await dataClient.getHoldingCattle({ cph })
      : [])

  return h.view(
    TEMPLATE,
    buildViewModel({ request, values, holdingCattle, errors: judged?.errors })
  )
}

/**
 * @param {Request} request - a request for a new animal, after
 *   demandUnsentReport
 * @param {MovementDetails} values
 * @returns {string | undefined} the id the report already holds the ear tag
 *   under, if it does
 */
function savedIdOf(request, values) {
  const earTag = plainEarTag(values.earTagNumber)

  return request.pre.report.animals.find(
    (animal) => plainEarTag(animal.animalId) === earTag
  )?.animalId
}

export const movementDetailsController = {
  /**
   * Shows one animal: blank for a new one, as saved for one in the report.
   * The summary sends the keeper here with recheck=1 when the animal no
   * longer passes, so its errors are shown.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    if (!request.params.animalId) {
      return showPage(request, h, BLANK)
    }

    const { earTagNumber, movementDate } = await animalClient.getAnimal(
      animalOf(request)
    )
    const values = { earTagNumber, movementDate }
    const judged =
      request.query.recheck === '1'
        ? await judgeAnimal(request, values)
        : undefined

    return showPage(request, h, values, judged)
  }
}

export const movementDetailsSubmitController = {
  /**
   * Saves the animal to the report on a valid Continue, as the death and
   * birth journeys do (LREG-1117 DQ7(c)); a changed ear tag moves the
   * animal to its new id. An ear tag entered as a new animal that the
   * report already holds updates that animal, so the browser's Back from
   * its check page and Continue again is no duplicate (LREG-1119 BQ1).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const values = {
      earTagNumber: request.payload.earTagNumber.trim(),
      movementDate: request.payload.movementDate.trim()
    }
    const animalId = request.params.animalId ?? savedIdOf(request, values)
    const judged = await judgeAnimal(request, values, animalId)

    if (judged.errors.length) {
      const page = await showPage(request, h, values, judged)

      return page.code(statusCodes.badRequest)
    }

    const saved = await animalClient.saveAnimal({
      ...reportOf(request),
      animalId,
      animal: {
        earTagNumber: plainEarTag(values.earTagNumber),
        movementDate: values.movementDate
      }
    })

    return h.redirect(checkPagePath(request, saved.animalId))
  }
}
