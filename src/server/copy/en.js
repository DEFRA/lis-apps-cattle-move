// Data only: no imports and no functions. Keys are cattle.move.<kind>.<field>[.<scenario>].
export const en = {
  'cattle.move.title.startOff': 'Start or continue off-movement report',
  'cattle.move.hint.startOrContinueOff':
    'If you start a new off-movement report, your previous draft will be deleted.',
  'cattle.move.title.startOn': 'Start or continue on-movement report',
  'cattle.move.hint.startOrContinueOn':
    'If you start a new on-movement report, your previous draft will be deleted.',
  'cattle.move.hint.continueDraft': 'Date started: {date}',
  'cattle.move.title.errorPrefix': 'Error: {title}',
  'cattle.move.error.startOrContinueOff.required':
    'Select if you want to start a new off-movement report or continue your draft off-movement report',
  'cattle.move.error.startOrContinueOn.required':
    'Select if you want to start a new on-movement report or continue your draft on-movement report',
  'cattle.move.heading.errorSummary': 'There is a problem',
  'cattle.move.heading.movementDetails': 'Movement details',
  'cattle.move.title.movementDetailsOff': 'Off-movement details',
  'cattle.move.label.movementDateOff': 'Off-movement date',
  'cattle.move.title.movementDetailsOn': 'On-movement details',
  'cattle.move.label.movementDateOn': 'On-movement date',
  // The Movement details messages (error.movementDate.*, error.earTagNumber.*)
  // are built as worded until content says otherwise (LREG-1119 RQ6, RQ7;
  // LREG-1117 DQ5)
  'cattle.move.error.movementDate.required': 'Enter the movement date',
  'cattle.move.error.movementDate.invalid':
    'Movement date must be a real date, for example 27/3/2026',
  'cattle.move.error.movementDate.future':
    'Movement date must be today or in the past',
  'cattle.move.error.movementDate.tooEarly':
    'Movement date must be on or after 1 January 2025',
  'cattle.move.error.earTagNumber.required': 'Enter the ear tag number',
  'cattle.move.error.earTagNumber.tooLong':
    'Ear tag number must be 15 characters or fewer',
  'cattle.move.error.earTagNumber.duplicate':
    'This ear tag number has already been added to this movement',
  'cattle.move.error.earTagNumber.notOnHolding':
    'The animal ear tag number you have entered is not registered on your holding',
  'cattle.move.error.earTagNumber.alreadyOnHolding':
    'The animal ear tag number you have entered is already registered on your holding',
  'cattle.move.error.earTagNumber.notRegistered':
    'The animal ear tag number you have entered is not registered',
  'cattle.move.inset.noCattle':
    'There are no cattle currently registered on your holding.',
  'cattle.move.hint.movementDate':
    'Select from the calendar or enter manually, for example 27/3/2026',
  'cattle.move.label.earTagNumber': 'Ear tag number',
  'cattle.move.hint.earTagNumberFull':
    'Enter the full animal ear tag number. For example, UK123456123456',
  'cattle.move.hint.earTagNumberPartial':
    'Enter all or part of the animal ear tag number, for example the last 3 digits or your herd mark',
  'cattle.move.heading.checkMovementDetails': 'Check details',
  'cattle.move.title.checkMovementDetailsOff': 'Check off-movement details',
  'cattle.move.title.checkMovementDetailsOn': 'Check on-movement details',
  'cattle.move.title.movementSummaryOff': 'Off-movement summary',
  'cattle.move.title.movementSummaryOn': 'On-movement summary',
  // The Movement summary messages (error.addAnother.*, error.animals.*) are
  // built as worded (LREG-1121 DQ6a); there is no limit on the animals, so no
  // message for too many (DQ10a)
  'cattle.move.error.addAnother.required':
    'Select yes to add more animals or no to continue',
  'cattle.move.error.addAnother.noAnimals':
    'Add at least one animal before continuing',
  'cattle.move.error.animals.notOnHolding':
    '{earTag} is not registered on your holding',
  'cattle.move.error.animals.notRegistered': '{earTag} is not registered',
  'cattle.move.error.animals.alreadyOnHolding':
    '{earTag} is already registered on your holding',
  'cattle.move.body.noAnimals': 'No animals have been added.',
  'cattle.move.label.addAnother': 'Add more animals',
  'cattle.move.heading.removeAnimal':
    'Are you sure you want to remove this animal from the movement?',
  'cattle.move.title.removeAnimal': 'Remove {earTag} from the movement',
  'cattle.move.body.removeAnimal': 'Ear tag number: {earTag}',
  'cattle.move.title.submit': 'Now submit your movement report',
  'cattle.move.body.submit':
    'By submitting this movement report you are confirming that, to the best of your knowledge, the details you are providing are correct.',
  'cattle.move.title.confirmation':
    '{count, plural, one {{count} movement reported} other {{count} movements reported}}',
  'cattle.move.body.confirmationReceived':
    'We have received your movement report. You will also receive a confirmation email.',
  'cattle.move.heading.whatHappensNext': 'What happens next',
  'cattle.move.body.whatHappensNext':
    'Records for all animals reported in the movement will be updated in the next 48 hours.',
  'cattle.move.body.confirmationReviewed':
    'You will receive an email once your report has been reviewed if it is successful or we require further information.'
}
