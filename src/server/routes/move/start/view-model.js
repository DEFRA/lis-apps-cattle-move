import { errorMessages } from '@defra/lis-infra-ui-services/copy'
import { format } from 'date-fns'

import { copy } from '#server/copy/index.js'
import { toUkDate } from '#server/common/helpers/calendar-date.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { holdingOverviewPath, movePath } from '../paths.js'

/** @import { Request } from '@hapi/hapi' */

export const START_NEW = 'new'
export const CONTINUE_DRAFT = 'continue'

// The two pages differ only in the direction, so it is named throughout
// (LREG-1075 DQ1)
const WORDING = {
  off: {
    heading: 'cattle.move.title.startOff',
    notice: 'cattle.move.hint.startOrContinueOff',
    startNewLabel: 'Start new off-movement',
    continueLabel: 'Continue draft off-movement'
  },
  on: {
    heading: 'cattle.move.title.startOn',
    notice: 'cattle.move.hint.startOrContinueOn',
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
  const { errorList, fieldErrors } = errorMessages(
    copy,
    'cattle.move.error',
    errors,
    {
      fields: {
        startOrContinue:
          direction === OFF_MOVEMENT
            ? 'startOrContinueOff'
            : 'startOrContinueOn'
      }
    }
  )
  const wording = WORDING[direction]
  const heading = copy(wording.heading)
  const dateStarted = format(
    toUkDate(new Date(draft.createdDate)),
    'd MMM yyyy'
  )

  return {
    pageTitle: errors.length
      ? copy('cattle.move.title.errorPrefix', { title: heading })
      : heading,
    heading,
    notice: copy(wording.notice),
    startNewLabel: wording.startNewLabel,
    continueLabel: wording.continueLabel,
    dateStartedHint: copy('cattle.move.hint.continueDraft', {
      date: dateStarted
    }),
    backLinkHref: holdingOverviewPath(cph),
    formAction: movePath(cph, direction),
    values: { startOrContinue },
    errorList,
    fieldErrors
  }
}
