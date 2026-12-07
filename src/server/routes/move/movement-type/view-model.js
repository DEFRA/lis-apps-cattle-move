import { backLinkPath, keepReturn } from '../check-return.js'
import {
  holdingOverviewPath,
  MOVEMENT_TYPE_PAGE,
  reportPagePath
} from '../paths.js'
import { getMessage } from './messages.js'

/** @import { MovementTypeAnswers } from '#server/journeys/movement/movement-type.js' */

const PAGE_TITLE = 'Is this an on or off movement?'
const HEADING = 'Select movement type'

/**
 * @param {object} answers
 * @returns {Required<MovementTypeAnswers>} the answer, blank when absent
 */
export function formValuesFrom(answers) {
  return { movementType: answers.movementType ?? '' }
}

/**
 * @param {object} options
 * @param {object} options.request
 * @param {Required<MovementTypeAnswers>} options.values
 * @param {{ field: string, code: string }[]} [options.errors]
 * @returns {object} the select movement type view model
 */
export function buildViewModel({ request, values, errors = [] }) {
  const { cph, submissionId } = request.params
  const errorList = errors.map((error) => ({
    text: getMessage(error),
    href: `#${error.field}`
  }))
  const fieldErrors = Object.fromEntries(
    errors.map((error) => [error.field, { text: getMessage(error) }])
  )

  return {
    pageTitle: errors.length ? `Error: ${PAGE_TITLE}` : PAGE_TITLE,
    heading: HEADING,
    backLinkHref: backLinkPath(request, holdingOverviewPath(cph)),
    formAction: keepReturn(
      request,
      reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE)
    ),
    values,
    errorList,
    fieldErrors
  }
}
