import { statusCodes } from '@defra/lis-infra-ui-services/status-codes'

import * as animalClient from '#server/services/temporary-be4fe/animal.js'
import * as dataClient from '#server/services/temporary-be4fe/data.js'
import {
  asHeldRows,
  rowsFrom,
  withoutBlankRows
} from '#server/journeys/movement/movement-details.js'
import { judgeRows } from '../animal-rules.js'
import { CHECK_PAGE } from '../check-return.js'
import { reportPagePath } from '../paths.js'
import { reportOf } from '../report-key.js'
import { buildViewModel } from './view-model.js'

/** @import { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi' */
/** @import { Row } from '#server/journeys/movement/movement-details.js' */

const TEMPLATE = 'move/movement-details/index'
const ADD = 'add'
const REMOVE_PREFIX = 'remove-'

/** @type {Row} */
const BLANK_ROW = { earTagNumber: '', movementDate: '' }

/**
 * @param {Row[]} rows
 * @returns {Row[]} the rows, or one blank row when there are none, so the
 *   page always asks for an animal
 */
function atLeastOneRow(rows) {
  return rows.length ? rows : [BLANK_ROW]
}

/**
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @param {Row[]} rows
 * @param {object} [judged] - the rows' errors and the holding's cattle, when
 *   the rows have been judged
 * @returns {Promise<ResponseObject>} the page showing the rows
 */
async function showRows(request, h, rows, judged) {
  const holdingCattle =
    judged?.holdingCattle ??
    (await dataClient.getHoldingCattle({ cph: request.params.cph }))

  return h.view(
    TEMPLATE,
    buildViewModel({
      request,
      movementType: request.pre.report.movementType,
      rows: atLeastOneRow(rows),
      holdingCattle,
      errors: judged?.errors
    })
  )
}

/**
 * @param {Request} request
 * @param {Row[]} rows
 * @returns {Promise<{ errors: object[], holdingCattle: object[] }>}
 */
function judge(request, rows) {
  return judgeRows({
    cph: request.params.cph,
    movementType: request.pre.report.movementType,
    rows
  })
}

export const movementDetailsController = {
  /**
   * Shows the report's animals, or one blank animal for a new report. The
   * check page sends the keeper back with recheck=1 when its animals no
   * longer pass, so their errors are shown.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const animals = await animalClient.getAnimals(reportOf(request))
    const rows = animals.map(({ earTagNumber, movementDate }) => ({
      earTagNumber,
      movementDate
    }))
    const judged =
      request.query.recheck === '1' ? await judge(request, rows) : undefined

    return showRows(request, h, rows, judged)
  }
}

export const movementDetailsSubmitController = {
  /**
   * Add and Remove re-render the rows as posted and save nothing (Q11,
   * Q42); Continue saves the rows only when every one passes.
   *
   * @param {Request} request - the Hapi request
   * @param {ResponseToolkit} h - the Hapi response toolkit
   * @returns {Promise<ResponseObject>} the response
   */
  async handler(request, h) {
    const { action } = request.payload
    const posted = rowsFrom(request.payload)

    if (action === ADD) {
      return showRows(request, h, [...posted, BLANK_ROW])
    }

    if (action.startsWith(REMOVE_PREFIX)) {
      const removed = Number(action.slice(REMOVE_PREFIX.length)) - 1

      return showRows(
        request,
        h,
        posted.filter((_, index) => index !== removed)
      )
    }

    const rows = withoutBlankRows(posted)
    const judged = await judge(request, rows)

    if (judged.errors.length) {
      const page = await showRows(request, h, rows, judged)

      return page.code(statusCodes.badRequest)
    }

    await animalClient.replaceAnimals({
      ...reportOf(request),
      animals: asHeldRows(rows)
    })

    const { cph, submissionId } = request.params

    return h.redirect(reportPagePath(cph, submissionId, CHECK_PAGE))
  }
}
