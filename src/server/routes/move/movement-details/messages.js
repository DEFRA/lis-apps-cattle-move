const MESSAGES = {
  earTagNumber: {
    noAnimals: () => 'Enter at least one ear tag number',
    required: (row) => `Enter the ear tag number for animal ${row}`,
    tooLong: (row) =>
      `Ear tag number for animal ${row} must be 15 characters or fewer`,
    duplicate: (row) =>
      `The ear tag number for animal ${row} has already been added to this movement`,
    notOnHolding: (row) =>
      `The animal ear tag number you have entered for animal ${row} is not registered on your holding`,
    // New copy (Q45), to be confirmed by content
    alreadyOnHolding: (row) =>
      `The animal ear tag number you have entered for animal ${row} is already registered on your holding`,
    // New copy (Q35), to be confirmed by content
    notRegistered: (row) =>
      `The animal ear tag number you have entered for animal ${row} is not registered`
  },
  movementDate: {
    required: (row) => `Enter the movement date for animal ${row}`,
    invalid: (row) =>
      `Movement date for animal ${row} must be a real date, for example 27/3/2026`,
    future: (row) =>
      `Movement date for animal ${row} must be today or in the past`,
    // New copy, to be confirmed by content
    tooEarly: (row) =>
      `Movement date for animal ${row} must be the same as or after 1 January 2025`
  }
}

/**
 * The text shown to the user for a validation result. Throws on an unknown
 * field or code so a new rule cannot reach the page without wording.
 * @param {string} field
 * @param {string} code
 * @param {number} row - the animal's number on the page
 * @returns {string}
 */
export function getMessage(field, code, row) {
  if (
    !Object.hasOwn(MESSAGES, field) ||
    !Object.hasOwn(MESSAGES[field], code)
  ) {
    throw new Error(`No message for ${field} ${code}`)
  }

  return MESSAGES[field][code](row)
}
