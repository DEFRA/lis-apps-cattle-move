import * as animalClient from '#server/services/be4fe/animal.js'
import { reportPagePath, SUMMARY_PAGE } from '../paths.js'
import { animalOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */

const TEMPLATE = 'move/remove-animal/index'

export const removeAnimalController = {
  /**
   * Asks to confirm the removal and changes nothing (LREG-1117 RQ13). An
   * animal no longer in the movement, as in a stale tab, never gets here:
   * demandQueuedAnimal sends it to the summary (LREG-1122 T2).
   *
   * @param {Request} request - the Hapi request, after demandQueuedAnimal
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {ResponseObject} the response
   */
  handler(request, h) {
    return h.view(TEMPLATE, buildViewModel({ request }))
  }
}

export const removeAnimalSubmitController = {
  /**
   * Yes takes the animal out and returns to the summary, with no message
   * (RQ13); removing the last one leaves the summary empty (RQ12). An animal
   * already gone is no error: demandQueuedAnimal sends it to the summary.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    await animalClient.removeAnimal(animalOf(request))

    return h.redirect(reportPagePath(request.params, SUMMARY_PAGE))
  }
}
