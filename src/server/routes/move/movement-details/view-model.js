import { messageCode } from '@defra/lis-infra-ui-services/copy'
import { format } from 'date-fns'
import { plainEarTag } from '@defra/lis-species-cattle'

import { copy } from '#server/copy/index.js'
import { DATE_FORMAT, toUkDate } from '#server/common/helpers/calendar-date.js'
import {
  EAR_TAG_NUMBER,
  MOVEMENT_DATE
} from '#server/journeys/movement/movement-details.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { queuedEarTagsOf } from '../animal-rules.js'
import {
  checkPagePath,
  isReturningToCheck,
  keepReturn
} from '../check-return.js'
import { echoed } from '../form-limits.js'
import {
  animalPagePath,
  holdingOverviewPath,
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */
/** @import { FieldError, MovementDetails } from '#server/journeys/movement/movement-details.js' */

const HEADING = copy('LRS-2516') // LRS-2516 Movement details

// The browser title names the direction; the heading does not (LREG-1117 DQ2)
const WORDING = {
  off: {
    pageTitle: copy('LRS-2517'), // LRS-2517 Off-movement details
    dateLabel: copy('LRS-2518') // LRS-2518 Off-movement date
  },
  on: {
    pageTitle: copy('LRS-2519'), // LRS-2519 On-movement details
    dateLabel: copy('LRS-2520') // LRS-2520 On-movement date
  }
}

const MESSAGE_CODES = {
  movementDate: {
    required: 'LRS-2521', // LRS-2521 Enter the movement date
    invalid: 'LRS-2522', // LRS-2522 Movement date must be a real date, for example 27/3/2026
    future: 'LRS-2523', // LRS-2523 Movement date must be today or in the past
    tooEarly: 'LRS-2524' // LRS-2524 Movement date must be on or after 1 January 2025
  },
  earTagNumber: {
    required: 'LRS-2525', // LRS-2525 Enter the ear tag number
    tooLong: 'LRS-2526', // LRS-2526 Ear tag number must be 15 characters or fewer
    duplicate: 'LRS-2527', // LRS-2527 This ear tag number has already been added to this movement
    notOnHolding: 'LRS-2528', // LRS-2528 The animal ear tag number you have entered is not registered on your holding
    alreadyOnHolding: 'LRS-2529', // LRS-2529 The animal ear tag number you have entered is already registered on your holding
    notRegistered: 'LRS-2530' // LRS-2530 The animal ear tag number you have entered is not registered
  }
}

/**
 * @param {Request} request
 * @returns {string} the page's own address, for a new animal or a saved one
 */
function ownPath(request) {
  const { params } = request

  return params.animalId
    ? animalPagePath(params, MOVEMENT_DETAILS_PAGE)
    : reportPagePath(params, MOVEMENT_DETAILS_PAGE)
}

/**
 * Back from a Change link is the check page it came from; otherwise the
 * summary once the movement holds another animal, and the holding overview
 * for its first (RQ17).
 * @param {Request} request
 * @param {string[]} queued - the movement's other animals
 * @returns {string}
 */
function backLinkPath(request, queued) {
  if (request.params.animalId && isReturningToCheck(request)) {
    return checkPagePath(request)
  }

  return queued.length
    ? reportPagePath(request.params, SUMMARY_PAGE)
    : holdingOverviewPath(request.params.cph)
}

/**
 * @param {object} options
 * @param {Request} options.request - after demandUnsentReport
 * @param {MovementDetails} options.values - to show in the fields
 * @param {HoldingAnimal[]} options.holdingCattle - read for an off movement
 * @param {FieldError[]} [options.errors]
 * @returns {object} the movement details view model
 */
export function buildViewModel({
  request,
  values,
  holdingCattle,
  errors = []
}) {
  const { direction } = request.params
  const isOffMovement = direction === OFF_MOVEMENT
  const { pageTitle, dateLabel } = WORDING[direction]
  const queued = queuedEarTagsOf(request)
  const queuedSet = new Set(queued.map((earTag) => plainEarTag(earTag)))
  const messages = errors.map(({ field: name, code }) => ({
    name,
    text: copy(messageCode(MESSAGE_CODES, name, code))
  }))
  const messageFor = (name) => {
    const message = messages.find((each) => each.name === name)

    return message && { text: message.text }
  }
  const field = (name) => ({
    value: echoed(values[name]),
    errorMessage: messageFor(name)
  })

  return {
    // LRS-2510 Error: {title}
    pageTitle: errors.length
      ? copy('LRS-2510', { title: pageTitle })
      : pageTitle,
    heading: HEADING,
    dateLabel,
    backLinkHref: backLinkPath(request, queued),
    formAction: keepReturn(request, ownPath(request)),
    isOnMovement: !isOffMovement,
    showNoCattle: isOffMovement && holdingCattle.length === 0,
    maxDate: format(toUkDate(new Date()), DATE_FORMAT),
    errorList: messages.map(({ name, text }) => ({
      text,
      href: `#${name}`
    })),
    fields: {
      [MOVEMENT_DATE]: field(MOVEMENT_DATE),
      [EAR_TAG_NUMBER]: field(EAR_TAG_NUMBER)
    },
    // The holding's cattle less those already in this movement (Q24)
    earTagItems: isOffMovement
      ? holdingCattle
          .map(({ earTagNumber }) => earTagNumber)
          .filter((earTagNumber) => !queuedSet.has(plainEarTag(earTagNumber)))
      : []
  }
}
