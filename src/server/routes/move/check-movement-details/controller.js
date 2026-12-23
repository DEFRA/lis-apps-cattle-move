import * as animalClient from '#server/services/be4fe/animal.js'
import * as dataClient from '#server/services/be4fe/data.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { judgeAnimal } from '../animal-rules.js'
import { returnOf } from '../check-return.js'
import {
  animalPagePath,
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'
import { animalOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/check-movement-details/index'

export const checkMovementDetailsController = {
  /**
   * Plays one saved animal back. An off movement shows its herd record,
   * read now and not stored.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { cph, direction } = request.params
    const [animal, holdingCattle] = await Promise.all([
      animalClient.getAnimal(animalOf(request)),
      direction === OFF_MOVEMENT ? dataClient.getHoldingCattle({ cph }) : []
    ])

    return h.view(TEMPLATE, buildViewModel({ request, animal, holdingCattle }))
  }
}

export const checkMovementDetailsSubmitController = {
  /**
   * Continue checks the animal again (Q28: the holding's cattle may have
   * changed) and goes on to the summary when it passes, otherwise back to
   * Movement details with its errors. Nothing is saved: Movement details'
   * Continue saved the animal (LREG-1117 DQ7(c)).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { params } = request
    const { earTagNumber, movementDate } = await animalClient.getAnimal(
      animalOf(request)
    )
    const { errors } = await judgeAnimal(request, {
      earTagNumber,
      movementDate
    })

    if (errors.length) {
      const word = returnOf(request) === 'summary' ? 'summary-check' : 'check'

      return h.redirect(
        `${animalPagePath(params, MOVEMENT_DETAILS_PAGE)}?return=${word}&recheck=1`
      )
    }

    return h.redirect(reportPagePath(params, SUMMARY_PAGE))
  }
}
