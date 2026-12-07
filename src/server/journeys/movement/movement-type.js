/*
 * The rules for the step that asks whether the animals are moving on to or
 * off the holding.
 */
import Joi from 'joi'

export const REQUIRED = 'required'
export const ON_MOVEMENT = 'on'
export const OFF_MOVEMENT = 'off'

/**
 * @typedef {object} MovementTypeAnswers
 * @property {string} [movementType] - on or off
 */

/**
 * The movement type. Anything but on or off counts as not given; the error's
 * message is its code, which the page words in its messages.js.
 */
export const movementTypeSchema = Joi.object({
  movementType: Joi.string()
    .trim()
    .valid(ON_MOVEMENT, OFF_MOVEMENT)
    .required()
    .messages({
      'any.only': REQUIRED,
      'any.required': REQUIRED,
      'string.base': REQUIRED,
      'string.empty': REQUIRED
    })
})
