// Built as worded until content says otherwise (LREG-1119 RQ6, RQ7; LREG-1117 DQ5)
const MESSAGES = {
  movementDate: {
    required: 'Enter the movement date',
    invalid: 'Movement date must be a real date, for example 27/3/2026',
    future: 'Movement date must be today or in the past',
    tooEarly: 'Movement date must be on or after 1 January 2025'
  },
  earTagNumber: {
    required: 'Enter the ear tag number',
    tooLong: 'Ear tag number must be 15 characters or fewer',
    duplicate: 'This ear tag number has already been added to this movement',
    notOnHolding:
      'The animal ear tag number you have entered is not registered on your holding',
    alreadyOnHolding:
      'The animal ear tag number you have entered is already registered on your holding',
    notRegistered:
      'The animal ear tag number you have entered is not registered'
  }
}

/**
 * The text shown to the user for a validation result. Throws on an unknown
 * field or code so a new rule cannot reach the page without wording.
 * @param {string} field
 * @param {string} code
 * @returns {string}
 */
export function getMessage(field, code) {
  if (
    !Object.hasOwn(MESSAGES, field) ||
    !Object.hasOwn(MESSAGES[field], code)
  ) {
    throw new Error(`No message for ${field} ${code}`)
  }

  return MESSAGES[field][code]
}
