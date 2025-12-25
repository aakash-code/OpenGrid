// ============================================================================
// Validation Rules - Built-in Rule Factories
// ============================================================================

import type { ValidationRule, ValidationContext } from './Validator';

// ============================================================================
// Rule Factory Functions
// ============================================================================

/**
 * Required field validation
 */
export function required(message: string = 'This field is required'): ValidationRule {
  return {
    type: 'required',
    message,
  };
}

/**
 * Minimum value validation
 */
export function min(value: number, message?: string): ValidationRule {
  return {
    type: 'min',
    value,
    message: message || `Value must be at least {min}`,
  };
}

/**
 * Maximum value validation
 */
export function max(value: number, message?: string): ValidationRule {
  return {
    type: 'max',
    value,
    message: message || `Value must be at most {max}`,
  };
}

/**
 * Value range validation
 */
export function range(minValue: number, maxValue: number, message?: string): ValidationRule[] {
  return [
    min(minValue, message || `Value must be between {min} and ${maxValue}`),
    max(maxValue, message || `Value must be between ${minValue} and {max}`),
  ];
}

/**
 * Minimum length validation
 */
export function minLength(length: number, message?: string): ValidationRule {
  return {
    type: 'minLength',
    value: length,
    message: message || `Must be at least {length} characters`,
  };
}

/**
 * Maximum length validation
 */
export function maxLength(length: number, message?: string): ValidationRule {
  return {
    type: 'maxLength',
    value: length,
    message: message || `Must be at most {length} characters`,
  };
}

/**
 * Exact length validation
 */
export function exactLength(length: number, message?: string): ValidationRule[] {
  const msg = message || `Must be exactly ${length} characters`;
  return [
    minLength(length, msg),
    maxLength(length, msg),
  ];
}

/**
 * Regex pattern validation
 */
export function pattern(regex: string | RegExp, message?: string): ValidationRule {
  return {
    type: 'pattern',
    value: regex,
    message: message || 'Invalid format',
  };
}

/**
 * Email validation
 */
export function email(message: string = 'Invalid email address'): ValidationRule {
  return {
    type: 'email',
    message,
  };
}

/**
 * URL validation
 */
export function url(message: string = 'Invalid URL'): ValidationRule {
  return {
    type: 'url',
    message,
  };
}

/**
 * Phone number validation
 */
export function phone(message: string = 'Invalid phone number'): ValidationRule {
  return {
    type: 'phone',
    message,
  };
}

/**
 * Number validation
 */
export function number(message: string = 'Must be a valid number'): ValidationRule {
  return {
    type: 'number',
    message,
  };
}

/**
 * Integer validation
 */
export function integer(message: string = 'Must be a whole number'): ValidationRule {
  return {
    type: 'integer',
    message,
  };
}

/**
 * Positive number validation
 */
export function positive(message: string = 'Must be a positive number'): ValidationRule {
  return {
    type: 'min',
    value: 0,
    message,
  };
}

/**
 * Date validation
 */
export function date(message: string = 'Invalid date'): ValidationRule {
  return {
    type: 'date',
    message,
  };
}

/**
 * Date range validation
 */
export function dateRange(
  minDate?: Date | string,
  maxDate?: Date | string,
  message?: string
): ValidationRule {
  return {
    type: 'dateRange',
    value: { min: minDate, max: maxDate },
    message: message || 'Date is out of allowed range',
  };
}

/**
 * Future date validation
 */
export function futureDate(message: string = 'Date must be in the future'): ValidationRule {
  return {
    type: 'dateRange',
    value: { min: new Date() },
    message,
  };
}

/**
 * Past date validation
 */
export function pastDate(message: string = 'Date must be in the past'): ValidationRule {
  return {
    type: 'dateRange',
    value: { max: new Date() },
    message,
  };
}

/**
 * Enum/allowed values validation
 */
export function oneOf(values: any[], message?: string): ValidationRule {
  return {
    type: 'enum',
    value: values,
    message: message || `Must be one of: ${values.join(', ')}`,
  };
}

/**
 * Unique value validation
 */
export function unique(message: string = 'Value must be unique'): ValidationRule {
  return {
    type: 'unique',
    message,
  };
}

/**
 * Custom validation
 */
export function custom(
  validator: (value: any, data: any, context: ValidationContext) => boolean | Promise<boolean>,
  message: string
): ValidationRule {
  return {
    type: 'custom',
    validator,
    message,
  };
}

/**
 * Async custom validation
 */
export function asyncCustom(
  asyncValidator: (value: any, data: any, context: ValidationContext) => Promise<boolean>,
  message: string
): ValidationRule {
  return {
    type: 'custom',
    asyncValidator,
    message,
  };
}

/**
 * Conditional validation - only validates when condition is met
 */
export function when(
  condition: (value: any, data: any) => boolean,
  rules: ValidationRule[]
): ValidationRule[] {
  return rules.map(rule => ({
    ...rule,
    when: condition,
  }));
}

/**
 * Warning severity (doesn't block save)
 */
export function asWarning(rule: ValidationRule): ValidationRule {
  return {
    ...rule,
    severity: 'warning',
  };
}

/**
 * Info severity (just informational)
 */
export function asInfo(rule: ValidationRule): ValidationRule {
  return {
    ...rule,
    severity: 'info',
  };
}

// ============================================================================
// Common Pattern Validators
// ============================================================================

/**
 * Alphanumeric only
 */
export function alphanumeric(message: string = 'Only letters and numbers allowed'): ValidationRule {
  return pattern(/^[a-zA-Z0-9]*$/, message);
}

/**
 * Letters only
 */
export function letters(message: string = 'Only letters allowed'): ValidationRule {
  return pattern(/^[a-zA-Z]*$/, message);
}

/**
 * Digits only
 */
export function digits(message: string = 'Only digits allowed'): ValidationRule {
  return pattern(/^[0-9]*$/, message);
}

/**
 * No whitespace
 */
export function noWhitespace(message: string = 'No whitespace allowed'): ValidationRule {
  return pattern(/^\S*$/, message);
}

/**
 * US Zip code
 */
export function zipCode(message: string = 'Invalid ZIP code'): ValidationRule {
  return pattern(/^\d{5}(-\d{4})?$/, message);
}

/**
 * Credit card number (basic validation)
 */
export function creditCard(message: string = 'Invalid credit card number'): ValidationRule {
  return pattern(/^\d{13,19}$/, message);
}

/**
 * IP address (IPv4)
 */
export function ipAddress(message: string = 'Invalid IP address'): ValidationRule {
  return pattern(
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/,
    message
  );
}

/**
 * Hex color
 */
export function hexColor(message: string = 'Invalid hex color'): ValidationRule {
  return pattern(/^#?([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, message);
}

/**
 * UUID
 */
export function uuid(message: string = 'Invalid UUID'): ValidationRule {
  return pattern(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    message
  );
}

// ============================================================================
// Composite Validators
// ============================================================================

/**
 * Username validation (alphanumeric, 3-20 chars)
 */
export function username(message?: string): ValidationRule[] {
  return [
    required(message || 'Username is required'),
    minLength(3, message || 'Username must be at least 3 characters'),
    maxLength(20, message || 'Username must be at most 20 characters'),
    alphanumeric(message || 'Username can only contain letters and numbers'),
  ];
}

/**
 * Password validation (8+ chars, letter, number, special char)
 */
export function password(options?: {
  minLength?: number;
  requireUppercase?: boolean;
  requireNumber?: boolean;
  requireSpecial?: boolean;
}): ValidationRule[] {
  const opts = {
    minLength: 8,
    requireUppercase: true,
    requireNumber: true,
    requireSpecial: true,
    ...options,
  };

  const rules: ValidationRule[] = [
    required('Password is required'),
    minLength(opts.minLength, `Password must be at least ${opts.minLength} characters`),
  ];

  if (opts.requireUppercase) {
    rules.push(pattern(/[A-Z]/, 'Password must contain an uppercase letter'));
  }

  if (opts.requireNumber) {
    rules.push(pattern(/[0-9]/, 'Password must contain a number'));
  }

  if (opts.requireSpecial) {
    rules.push(pattern(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain a special character'));
  }

  return rules;
}

/**
 * Currency validation
 */
export function currency(options?: {
  min?: number;
  max?: number;
  allowNegative?: boolean;
}): ValidationRule[] {
  const rules: ValidationRule[] = [number('Must be a valid currency amount')];

  if (!options?.allowNegative) {
    rules.push(min(0, 'Amount cannot be negative'));
  }

  if (options?.min !== undefined) {
    rules.push(min(options.min, `Amount must be at least ${options.min}`));
  }

  if (options?.max !== undefined) {
    rules.push(max(options.max, `Amount cannot exceed ${options.max}`));
  }

  return rules;
}

/**
 * Percentage validation (0-100)
 */
export function percentage(message?: string): ValidationRule[] {
  return [
    number('Must be a valid percentage'),
    min(0, message || 'Percentage cannot be negative'),
    max(100, message || 'Percentage cannot exceed 100'),
  ];
}

export default {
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
};
