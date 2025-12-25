// ============================================================================
// Validation - Export Module
// ============================================================================

export {
  Validator,
  validator,
  type ValidationRule,
  type ValidationRuleType,
  type ValidationContext,
  type ValidationError,
  type ValidationResult,
  type CellValidationResult,
} from './Validator';

export {
  ValidationDisplay,
  ValidationSummary,
  useValidationState,
  type ValidationDisplayProps,
  type ValidationSummaryProps,
} from './ValidationDisplay';

export {
  default as ValidationRules,
  required,
  min,
  max,
  range,
  minLength,
  maxLength,
  exactLength,
  pattern,
  email,
  url,
  phone,
  number,
  integer,
  positive,
  date,
  dateRange,
  futureDate,
  pastDate,
  oneOf,
  unique,
  custom,
  asyncCustom,
  when,
  asWarning,
  asInfo,
  alphanumeric,
  letters,
  digits,
  noWhitespace,
  zipCode,
  creditCard,
  ipAddress,
  hexColor,
  uuid,
  username,
  password,
  currency,
  percentage,
} from './ValidationRules';
