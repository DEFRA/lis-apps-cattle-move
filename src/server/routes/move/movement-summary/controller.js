import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import { staleAnimalsOf } from '../animal-rules.js'
import { MOVEMENT_DETAILS_PAGE, reportPagePath, SUBMIT_PAGE } from '../paths.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */
/** @import { StaleAnimal } from '#server/journeys/movement/movement-details.js' */
/** @import { SummaryError } from './view-model.js' */

const TEMPLATE = 'move/movement-summary/index'

/**
 * @param {StaleAnimal[]} stale
 * @returns {SummaryError[]} one error naming each animal that may not be
 *   moved now (LREG-1121 DQ6a)
 */
function staleErrors(stale) {
  return stale.map(({ animalId, earTagNumber, code }) => ({
    field: 'animals',
    code,
    animalId,
    earTagNumber
  }))
}

/**
 * @param {string} addAnother - the answer to "Add more animals", not yes
 * @param {Awaited<ReturnType<typeof staleAnimalsOf>>} judged
 * @returns {SummaryError[]} none when the movement can go on to submit
 */
function validate(addAnother, { animals, stale }) {
  if (addAnother !== 'no') {
    return [{ field: 'addAnother', code: 'required' }]
  }

  if (!animals.length) {
    return [{ field: 'addAnother', code: 'noAnimals' }]
  }

  return staleErrors(stale)
}

export const movementSummaryController = {
  /**
   * Lists the movement's animals, or says there are none (LREG-1117 RQ12).
   * Submit sends the keeper here with recheck=1 when an animal no longer
   * passes, so each one's error is shown.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { animals, holdingCattle, stale } = await staleAnimalsOf(request)
    const errors = request.query.recheck === '1' ? staleErrors(stale) : []

    return h.view(
      TEMPLATE,
      buildViewModel({ request, animals, holdingCattle, errors })
    )
  }
}

export const movementSummarySubmitController = {
  /**
   * Yes opens a blank Movement details, however many animals are queued
   * (DQ10a: no limit). No checks the animals again (Q28) and goes on to
   * submit when every one passes.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { params } = request
    const { addAnother } = request.payload

    if (addAnother === 'yes') {
      return h.redirect(reportPagePath(params, MOVEMENT_DETAILS_PAGE))
    }

    const judged = await staleAnimalsOf(request)
    const errors = validate(addAnother, judged)

    if (errors.length) {
      return h
        .view(
          TEMPLATE,
          buildViewModel({
            request,
            animals: judged.animals,
            holdingCattle: judged.holdingCattle,
            addAnother,
            errors
          })
        )
        .code(statusCodes.badRequest)
    }

    return h.redirect(reportPagePath(params, SUBMIT_PAGE))
  }
}
