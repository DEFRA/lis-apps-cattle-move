import { format, parseISO } from 'date-fns'
import { plainEarTag } from '@defra/lis-species-cattle'
import { formatEarTag } from '@defra/lis-infra-ui-services/nunjucks/filters'

import { parsedDate } from '#server/journeys/movement/date-answer.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/movement-type.js'
import { CHECK_PAGE, withReturnToCheck } from '../check-return.js'
import {
  MOVEMENT_DETAILS_PAGE,
  MOVEMENT_TYPE_PAGE,
  reportPagePath
} from '../paths.js'

/** @import { HeldAnimal } from '#server/services/be4fe/animal.js' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */

const PAGE_TITLE = 'Check movement details'
const LONG_DATE = 'd MMMM yyyy'

/**
 * @param {string} key
 * @param {string} text
 * @returns {object} a summary list row without actions
 */
function row(key, text) {
  return { key: { text: key }, value: { text } }
}

/**
 * @param {string} value - a date as typed, D/M/YYYY
 * @returns {string} the date written out; as typed, should it not parse
 */
function longMovementDate(value) {
  const date = parsedDate(value)

  return date ? format(date, LONG_DATE) : value
}

/**
 * @param {HoldingAnimal | undefined} herdRecord - the animal on the holding,
 *   for an off movement
 * @returns {object[]} its date of birth, sex and breed; none without one
 */
function herdRecordRows(herdRecord) {
  if (!herdRecord) {
    return []
  }

  return [
    row(
      'Date of birth',
      herdRecord.dateOfBirth
        ? format(parseISO(herdRecord.dateOfBirth), LONG_DATE)
        : ''
    ),
    row('Sex', herdRecord.sex ?? ''),
    row('Breed', herdRecord.breed ?? '')
  ]
}

/**
 * @param {object} options
 * @param {object} options.request
 * @param {string} options.movementType - on or off
 * @param {HeldAnimal[]} options.animals - the report's animals, at least one
 * @param {HoldingAnimal[]} options.holdingCattle - the holding's cattle, for
 *   an off movement; read at render and not stored
 * @returns {object} the check movement details view model
 */
export function buildViewModel({
  request,
  movementType,
  animals,
  holdingCattle
}) {
  const { cph, submissionId } = request.params
  const isOffMovement = movementType === OFF_MOVEMENT
  const herd = new Map(
    holdingCattle.map((animal) => [plainEarTag(animal.earTagNumber), animal])
  )
  const dateKey = isOffMovement ? 'Off movement date' : 'On movement date'
  const detailsPath = withReturnToCheck(
    reportPagePath(cph, submissionId, MOVEMENT_DETAILS_PAGE)
  )
  const formAction = reportPagePath(cph, submissionId, CHECK_PAGE)

  return {
    pageTitle: PAGE_TITLE,
    heading: PAGE_TITLE,
    backLinkHref: reportPagePath(cph, submissionId, MOVEMENT_DETAILS_PAGE),
    formAction,
    movementTypeRows: [
      {
        ...row('Movement type', isOffMovement ? 'Off movement' : 'On movement'),
        actions: {
          items: [
            {
              href: withReturnToCheck(
                reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE)
              ),
              text: 'Change',
              visuallyHiddenText: 'movement type'
            }
          ]
        }
      }
    ],
    cards: animals.map((animal, index) => {
      const number = index + 1
      const earTag = plainEarTag(animal.earTagNumber)

      return {
        id: `animal-${number}`,
        title: `Animal ${number}`,
        name: `animal ${number}`,
        changeHref: `${detailsPath}#earTagNumber-${number}`,
        removeValue: animals.length > 1 ? animal.animalId : undefined,
        // The redirect back here keeps the fragment, so the page opens at the
        // card before the removed one (Q48)
        removeAction: `${formAction}#animal-${Math.max(number - 1, 1)}`,
        rows: [
          row('Ear tag number', formatEarTag(earTag)),
          // On movement cards show no herd record (Q25)
          ...herdRecordRows(isOffMovement ? herd.get(earTag) : undefined),
          row(dateKey, longMovementDate(animal.movementDate))
        ]
      }
    })
  }
}
