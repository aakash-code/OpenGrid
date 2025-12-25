// ============================================================================
// Validator - Rule-Based Validation Engine
// ============================================================================

import type { RowNode, ColumnDef, GridApi, ColumnApi } from '../../../types';

// ============================================================================
// Types
// ============================================================================

export type ValidationRuleType =
  | 'required'
  | 'min'
  | 'max'
  | 'minLength'
  | 'maxLength'
  | 'pattern'
  | 'email'
  | 'url'
  | 'phone'
  | 'number'
  | 'integer'
  | 'date'
  | 'dateRange'
  | 'enum'
  | 'unique'
  | 'custom';

export interface ValidationRule {
  /** Rule type */
  type: ValidationRuleType;
  /** Value for the rule (depends on type) */
  value?: any;
  /** Error message (can include placeholders like {value}, {min}, {max}) */
  message: string;
  /** Custom validator function (for 'custom' type) */
  validator?: (
    value: any,
    data: any,
    context: ValidationContext
  ) => boolean | Promise<boolean>;
  /** Async validator function */
  asyncValidator?: (
    value: any,
    data: any,
    context: ValidationContext
  ) => Promise<boolean>;
  /** Only validate when condition is met */
  when?: (value: any, data: any) => boolean;
  /** Validation severity */
  severity?: 'error' | 'warning' | 'info';
}

export interface ValidationContext {
  node: RowNode;
  column: ColumnDef;
  api: GridApi;
  columnApi: ColumnApi;
  field: string;
  allData: any[];
}

export interface ValidationError {
  field: string;
  message: string;
  rule: ValidationRuleType;
  severity: 'error' | 'warning' | 'info';
  value?: any;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
}

export interface CellValidationResult {
  rowId: string;
  field: string;
  valid: boolean;
  errors: ValidationError[];
}

// ============================================================================
// Validator Class
// ============================================================================

export class Validator {
  private rules: Map<string, ValidationRule[]> = new Map();
  private validationCache: Map<string, ValidationResult> = new Map();
  private asyncValidationInProgress: Map<string, Promise<ValidationResult>> = new Map();

  /**
   * Add validation rules for a field
   */
  addRules(field: string, rules: ValidationRule[]): void {
    const existing = this.rules.get(field) || [];
    this.rules.set(field, [...existing, ...rules]);
  }

  /**
   * Set validation rules for a field (replaces existing)
   */
  setRules(field: string, rules: ValidationRule[]): void {
    this.rules.set(field, rules);
    this.clearCacheForField(field);
  }

  /**
   * Get validation rules for a field
   */
  getRules(field: string): ValidationRule[] {
    return this.rules.get(field) || [];
  }

  /**
   * Remove validation rules for a field
   */
  removeRules(field: string): void {
    this.rules.delete(field);
    this.clearCacheForField(field);
  }

  /**
   * Clear validation cache
   */
  clearCache(): void {
    this.validationCache.clear();
  }

  /**
   * Clear cache for a specific field
   */
  clearCacheForField(field: string): void {
    for (const key of this.validationCache.keys()) {
      if (key.includes(`_${field}_`)) {
        this.validationCache.delete(key);
      }
    }
  }

  /**
   * Validate a single value
   */
  async validate(
    value: any,
    rules: ValidationRule[],
    context: ValidationContext
  ): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];

    for (const rule of rules) {
      // Check condition
      if (rule.when && !rule.when(value, context.node.data)) {
        continue;
      }

      const isValid = await this.evaluateRule(value, rule, context);

      if (!isValid) {
        const error: ValidationError = {
          field: context.field,
          message: this.formatMessage(rule.message, value, rule),
          rule: rule.type,
          severity: rule.severity || 'error',
          value: rule.value,
        };

        if (error.severity === 'error') {
          errors.push(error);
        } else {
          warnings.push(error);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate a cell value
   */
  async validateCell(
    value: any,
    field: string,
    context: ValidationContext
  ): Promise<ValidationResult> {
    const cacheKey = `${context.node.id}_${field}_${JSON.stringify(value)}`;

    // Check cache
    if (this.validationCache.has(cacheKey)) {
      return this.validationCache.get(cacheKey)!;
    }

    // Check if async validation is in progress
    if (this.asyncValidationInProgress.has(cacheKey)) {
      return this.asyncValidationInProgress.get(cacheKey)!;
    }

    const rules = this.getRules(field);
    if (rules.length === 0) {
      return { valid: true, errors: [], warnings: [] };
    }

    const validationPromise = this.validate(value, rules, { ...context, field });

    // Track async validation
    this.asyncValidationInProgress.set(cacheKey, validationPromise);

    const result = await validationPromise;

    // Cache result
    this.validationCache.set(cacheKey, result);
    this.asyncValidationInProgress.delete(cacheKey);

    return result;
  }

  /**
   * Validate an entire row
   */
  async validateRow(
    data: any,
    context: Omit<ValidationContext, 'field'>
  ): Promise<Map<string, ValidationResult>> {
    const results = new Map<string, ValidationResult>();

    for (const [field, rules] of this.rules) {
      const value = data[field];
      const result = await this.validate(value, rules, { ...context, field });
      results.set(field, result);
    }

    return results;
  }

  /**
   * Evaluate a single rule
   */
  private async evaluateRule(
    value: any,
    rule: ValidationRule,
    context: ValidationContext
  ): Promise<boolean> {
    switch (rule.type) {
      case 'required':
        return this.validateRequired(value);

      case 'min':
        return this.validateMin(value, rule.value);

      case 'max':
        return this.validateMax(value, rule.value);

      case 'minLength':
        return this.validateMinLength(value, rule.value);

      case 'maxLength':
        return this.validateMaxLength(value, rule.value);

      case 'pattern':
        return this.validatePattern(value, rule.value);

      case 'email':
        return this.validateEmail(value);

      case 'url':
        return this.validateUrl(value);

      case 'phone':
        return this.validatePhone(value);

      case 'number':
        return this.validateNumber(value);

      case 'integer':
        return this.validateInteger(value);

      case 'date':
        return this.validateDate(value);

      case 'dateRange':
        return this.validateDateRange(value, rule.value);

      case 'enum':
        return this.validateEnum(value, rule.value);

      case 'unique':
        return this.validateUnique(value, context);

      case 'custom':
        if (rule.asyncValidator) {
          return rule.asyncValidator(value, context.node.data, context);
        }
        if (rule.validator) {
          return rule.validator(value, context.node.data, context);
        }
        return true;

      default:
        return true;
    }
  }

  // ============================================================================
  // Built-in Validators
  // ============================================================================

  private validateRequired(value: any): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string' && value.trim() === '') return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  }

  private validateMin(value: any, min: number): boolean {
    if (value === null || value === undefined) return true;
    const num = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(num)) return true;
    return num >= min;
  }

  private validateMax(value: any, max: number): boolean {
    if (value === null || value === undefined) return true;
    const num = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(num)) return true;
    return num <= max;
  }

  private validateMinLength(value: any, minLength: number): boolean {
    if (value === null || value === undefined) return true;
    const str = String(value);
    return str.length >= minLength;
  }

  private validateMaxLength(value: any, maxLength: number): boolean {
    if (value === null || value === undefined) return true;
    const str = String(value);
    return str.length <= maxLength;
  }

  private validatePattern(value: any, pattern: string | RegExp): boolean {
    if (value === null || value === undefined || value === '') return true;
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    return regex.test(String(value));
  }

  private validateEmail(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(String(value));
  }

  private validateUrl(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    try {
      new URL(String(value));
      return true;
    } catch {
      return false;
    }
  }

  private validatePhone(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    // Basic phone validation (international format)
    const phoneRegex = /^\+?[\d\s\-()]{7,}$/;
    return phoneRegex.test(String(value));
  }

  private validateNumber(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    const num = typeof value === 'number' ? value : parseFloat(value);
    return !isNaN(num) && isFinite(num);
  }

  private validateInteger(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    const num = typeof value === 'number' ? value : parseFloat(value);
    return !isNaN(num) && Number.isInteger(num);
  }

  private validateDate(value: any): boolean {
    if (value === null || value === undefined || value === '') return true;
    if (value instanceof Date) return !isNaN(value.getTime());
    const parsed = Date.parse(value);
    return !isNaN(parsed);
  }

  private validateDateRange(value: any, range: { min?: Date | string; max?: Date | string }): boolean {
    if (value === null || value === undefined || value === '') return true;

    const date = value instanceof Date ? value : new Date(value);
    if (isNaN(date.getTime())) return true;

    if (range.min) {
      const minDate = new Date(range.min);
      if (date < minDate) return false;
    }

    if (range.max) {
      const maxDate = new Date(range.max);
      if (date > maxDate) return false;
    }

    return true;
  }

  private validateEnum(value: any, allowedValues: any[]): boolean {
    if (value === null || value === undefined) return true;
    return allowedValues.includes(value);
  }

  private validateUnique(value: any, context: ValidationContext): boolean {
    if (value === null || value === undefined || value === '') return true;

    const { allData, node, field } = context;
    const currentId = node.id;

    return !allData.some((row: any) => {
      if (row.id === currentId) return false;
      return row[field] === value;
    });
  }

  // ============================================================================
  // Message Formatting
  // ============================================================================

  private formatMessage(template: string, value: any, rule: ValidationRule): string {
    let message = template;

    // Replace placeholders
    message = message.replace('{value}', String(value ?? ''));

    if (rule.value !== undefined) {
      if (typeof rule.value === 'object') {
        message = message.replace('{min}', String(rule.value.min ?? ''));
        message = message.replace('{max}', String(rule.value.max ?? ''));
      } else {
        message = message.replace('{min}', String(rule.value));
        message = message.replace('{max}', String(rule.value));
        message = message.replace('{length}', String(rule.value));
        message = message.replace('{pattern}', String(rule.value));
      }
    }

    return message;
  }
}

// ============================================================================
// Singleton instance
// ============================================================================

export const validator = new Validator();

export default Validator;
