import { isTooLongEarTagNumber } from '@defra/lis-species-cattle'
import Joi from 'joi'

export const REQUIRED = 'required'
export const TOO_LONG = 'tooLong'

/**
 * @returns {Joi.StringSchema} an answer that must be given: a blank one, or
 *   one of only spaces, counts as not given
 */
export function answer() {
  return Joi.string()
    .trim()
    .empty(Joi.string().allow('').pattern(/^\s*$/))
    .required()
}

/**
 * @param {Joi.CustomValidator<string>} whichAnimal - a Joi rule for which
 *   animal's ear tag number it may be
 * @returns {Joi.StringSchema} an ear tag number that must be given. One too
 *   long is refused for its length alone, without asking which animal it
 *   is.
 */
export function earTagNumberAnswer(whichAnimal) {
  return answer().custom((value, helpers) =>
    isTooLongEarTagNumber(value)
      ? helpers.message(TOO_LONG)
      : whichAnimal(value, helpers)
  )
}
