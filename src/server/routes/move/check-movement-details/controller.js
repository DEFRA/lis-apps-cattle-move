import * as animalClient from '#server/services/temporary-be4fe/animal.js'
import * as dataClient from '#server/services/temporary-be4fe/data.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/movement-type.js'
import { recheckAnimals } from '../animal-rules.js'
import { CHECK_PAGE } from '../check-return.js'
import { SUBMIT_PAGE, reportPagePath } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/check-movement-details/index'

export const checkMovementDetailsController = {
  /**
   * Plays the movement back. An off movement shows each animal's herd
   * record, read now and not stored.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { movementType } = request.pre.report
    const [animals, holdingCattle] = await Promise.all([
      animalClient.getAnimals(reportOf(request)),
      movementType === OFF_MOVEMENT
        ? dataClient.getHoldingCattle({ cph: request.params.cph })
        : []
    ])

    return h.view(
      TEMPLATE,
      buildViewModel({ request, movementType, animals, holdingCattle })
    )
  }
}

export const checkMovementDetailsSubmitController = {
  /**
   * Remove takes an animal out at once and comes back here (Q27); Continue
   * checks the animals again and goes on only when every one passes (Q28).
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { cph, submissionId } = request.params
    const { remove } = request.payload

    if (remove) {
      await animalClient.removeAnimal({
        ...reportOf(request),
        animalId: remove
      })

      return h.redirect(reportPagePath(cph, submissionId, CHECK_PAGE))
    }

    const recheckPath = await recheckAnimals(request)

    if (recheckPath) {
      return h.redirect(recheckPath)
    }

    return h.redirect(reportPagePath(cph, submissionId, SUBMIT_PAGE))
  }
}
