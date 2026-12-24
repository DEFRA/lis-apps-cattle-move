import { format } from 'date-fns'

import { toUkDate } from '#server/common/helpers/calendar-date.js'
import { holdingOverviewPath, movePath } from '../paths.js'
import { getMessage } from './messages.js'

/** @import { Request } from '@hapi/hapi' */

export const START_NEW = 'new'
export const CONTINUE_DRAFT = 'continue'

// The two pages differ only in the direction, so it is named throughout
// (LREG-1075 DQ1)
const WORDING = {
  off: {
    heading: 'Start or continue off-movement report',
    notice:
      'If you start a new off-movement report, your previous draft will be deleted.',
    startNewLabel: 'Start new off-movement',
    continueLabel: 'Continue draft off-movement'
  },
  on: {
    heading: 'Start or continue on-movement report',
    notice:
      'If you start a new on-movement report, your previous draft will be deleted.',
    startNewLabel: 'Start new on-movement',
    continueLabel: 'Continue draft on-movement'
  }
}

/**
 * @param {object} options
 * @param {Request} options.request
 * @param {{ createdDate: string }} options.draft - the draft to continue
 * @param {string} [options.startOrContinue] - the option chosen
 * @param {{ field: string, code: string }[]} [options.errors]
 * @returns {object} the start or continue view model
 */
export function buildViewModel({
  request,
  draft,
  startOrContinue = '',
  errors = []
}) {
  const { cph, direction } = request.params
  const { heading, notice, startNewLabel, continueLabel } = WORDING[direction]
  const errorList = errors.map((error) => ({
    text: getMessage(error, direction),
    href: `#${error.field}`
  }))
  const fieldErrors = Object.fromEntries(
    errors.map((error) => [error.field, { text: getMessage(error, direction) }])
  )
  const dateStarted = format(
    toUkDate(new Date(draft.createdDate)),
    'd MMM yyyy'
  )

  return {
    pageTitle: errors.length ? `Error: ${heading}` : heading,
    heading,
    notice,
    startNewLabel,
    continueLabel,
    dateStartedHint: `Date started: ${dateStarted}`,
    backLinkHref: holdingOverviewPath(cph),
    formAction: movePath(cph, direction),
    values: { startOrContinue },
    errorList,
    fieldErrors
  }
}
