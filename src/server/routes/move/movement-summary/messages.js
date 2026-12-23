import { plainEarTag } from '@defra/lis-species-cattle'
import { formatEarTag } from '@defra/lis-infra-ui-services/nunjucks/filters'

// Built as worded (LREG-1121 DQ6a); there is no limit on the animals, so no
// message for too many (DQ10a)
const MESSAGES = {
  addAnother: {
    required: () => 'Select yes to add more animals or no to continue',
    noAnimals: () => 'Add at least one animal before continuing'
  },
  animals: {
    notOnHolding: (tag) => `${tag} is not registered on your holding`,
    notRegistered: (tag) => `${tag} is not registered`,
    alreadyOnHolding: (tag) => `${tag} is already registered on your holding`
  }
}

/**
 * The text shown to the user for a validation result. Throws on an unknown
 * field or code so a new rule cannot reach the page without wording.
 * @param {object} error
 * @param {string} error.field
 * @param {string} error.code
 * @param {string} [error.earTagNumber] - the animal an animals error is about
 * @returns {string}
 */
export function getMessage({ field, code, earTagNumber = '' }) {
  if (
    !Object.hasOwn(MESSAGES, field) ||
    !Object.hasOwn(MESSAGES[field], code)
  ) {
    throw new Error(`No message for ${field} ${code}`)
  }

  return MESSAGES[field][code](formatEarTag(plainEarTag(earTagNumber)))
}
