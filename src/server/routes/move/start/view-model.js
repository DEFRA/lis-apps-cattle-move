import { messageCode } from '@defra/lis-infra-ui-services/copy'
import { format } from 'date-fns'

import { copy } from '#server/copy/index.js'
import { toUkDate } from '#server/common/helpers/calendar-date.js'
import { holdingOverviewPath, movePath } from '../paths.js'

/** @import { Request } from '@hapi/hapi' */

export const START_NEW = 'new'
export const CONTINUE_DRAFT = 'continue'

// The two pages differ only in the direction, so it is named throughout
// (LREG-1075 DQ1)
const CODES = {
  off: {
    heading: 'LRS-2501', // LRS-2501 Start or continue off-movement report
    notice: 'LRS-2502', // LRS-2502 If you start a new off-movement report...
    startNewLabel: 'LRS-2503', // LRS-2503 Start new off-movement
    continueLabel: 'LRS-2504' // LRS-2504 Continue draft off-movement
  },
  on: {
    heading: 'LRS-2505', // LRS-2505 Start or continue on-movement report
    notice: 'LRS-2506', // LRS-2506 If you start a new on-movement report...
    startNewLabel: 'LRS-2507', // LRS-2507 Start new on-movement
    continueLabel: 'LRS-2508' // LRS-2508 Continue draft on-movement
  }
}

const MESSAGE_CODES = {
  off: {
    startOrContinue: {
      required: 'LRS-2511' // LRS-2511 Select if you want to start a new off-movement report...
    }
  },
  on: {
    startOrContinue: {
      required: 'LRS-2512' // LRS-2512 Select if you want to start a new on-movement report...
    }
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
  const messages = errors.map(({ field, code }) => ({
    field,
    text: copy(messageCode(MESSAGE_CODES[direction], field, code))
  }))
  const errorList = messages.map(({ field, text }) => ({
    text,
    href: `#${field}`
  }))
  const fieldErrors = Object.fromEntries(
    messages.map(({ field, text }) => [field, { text }])
  )
  const codes = CODES[direction]
  const heading = copy(codes.heading)
  const dateStarted = format(
    toUkDate(new Date(draft.createdDate)),
    'd MMM yyyy'
  )

  return {
    // LRS-2510 Error: {title}
    pageTitle: errors.length ? copy('LRS-2510', { title: heading }) : heading,
    heading,
    notice: copy(codes.notice),
    startNewLabel: copy(codes.startNewLabel),
    continueLabel: copy(codes.continueLabel),
    // LRS-2509 Date started: {date}
    dateStartedHint: copy('LRS-2509', { date: dateStarted }),
    backLinkHref: holdingOverviewPath(cph),
    formAction: movePath(cph, direction),
    values: { startOrContinue },
    errorList,
    fieldErrors
  }
}
