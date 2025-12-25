// ============================================================================
// Numeric Editor - Number Input with Formatting and Validation
// ============================================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { CellEditorParams } from '../../../types';

export interface NumericEditorProps extends CellEditorParams {
  /** Minimum allowed value */
  min?: number;
  /** Maximum allowed value */
  max?: number;
  /** Step increment for arrows/keyboard */
  step?: number;
  /** Number of decimal places */
  precision?: number;
  /** Show increment/decrement buttons */
  showButtons?: boolean;
  /** Allow negative numbers */
  allowNegative?: boolean;
  /** Thousand separator */
  thousandSeparator?: string;
  /** Decimal separator */
  decimalSeparator?: string;
  /** Prefix (e.g., '$') */
  prefix?: string;
  /** Suffix (e.g., '%') */
  suffix?: string;
  /** Placeholder text */
  placeholder?: string;
}

export function NumericEditor({
  value,
  onValueChange,
  stopEditing,
  min,
  max,
  step = 1,
  precision,
  showButtons = false,
  allowNegative = true,
  thousandSeparator = '',
  decimalSeparator = '.',
  prefix = '',
  suffix = '',
  placeholder = '',
}: NumericEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Parse initial value
  const parseValue = (val: any): number | null => {
    if (val === null || val === undefined || val === '') return null;
    if (typeof val === 'number') return val;

    // Remove formatting
    let cleaned = String(val)
      .replace(new RegExp(`\\${thousandSeparator}`, 'g'), '')
      .replace(decimalSeparator, '.');

    // Remove prefix/suffix
    if (prefix) cleaned = cleaned.replace(prefix, '');
    if (suffix) cleaned = cleaned.replace(suffix, '');

    const num = parseFloat(cleaned.trim());
    return isNaN(num) ? null : num;
  };

  const [numericValue, setNumericValue] = useState<number | null>(() => parseValue(value));
  const [displayValue, setDisplayValue] = useState<string>(() => {
    const parsed = parseValue(value);
    return parsed !== null ? formatNumber(parsed) : '';
  });
  const [isFocused, setIsFocused] = useState(true);

  // Format number for display
  function formatNumber(num: number): string {
    if (num === null || num === undefined) return '';

    let formatted: string;

    if (precision !== undefined) {
      formatted = num.toFixed(precision);
    } else {
      formatted = String(num);
    }

    // Apply decimal separator
    if (decimalSeparator !== '.') {
      formatted = formatted.replace('.', decimalSeparator);
    }

    // Apply thousand separator
    if (thousandSeparator) {
      const parts = formatted.split(decimalSeparator);
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousandSeparator);
      formatted = parts.join(decimalSeparator);
    }

    return formatted;
  }

  // Clamp value to min/max
  const clampValue = useCallback((num: number): number => {
    if (min !== undefined && num < min) return min;
    if (max !== undefined && num > max) return max;
    return num;
  }, [min, max]);

  // Handle input change
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDisplayValue(raw);

    // Allow empty input
    if (!raw || raw === '-') {
      setNumericValue(null);
      return;
    }

    // Parse the input
    const parsed = parseValue(raw);
    if (parsed !== null) {
      setNumericValue(parsed);
    }
  }, []);

  // Handle blur - validate and format
  const handleBlur = useCallback(() => {
    setIsFocused(false);

    if (numericValue === null) {
      setDisplayValue('');
      onValueChange(null);
      return;
    }

    // Validate negative
    let finalValue = numericValue;
    if (!allowNegative && finalValue < 0) {
      finalValue = 0;
    }

    // Clamp to range
    finalValue = clampValue(finalValue);

    // Apply precision
    if (precision !== undefined) {
      finalValue = parseFloat(finalValue.toFixed(precision));
    }

    setNumericValue(finalValue);
    setDisplayValue(formatNumber(finalValue));
    onValueChange(finalValue);
  }, [numericValue, allowNegative, clampValue, precision, onValueChange]);

  // Handle focus - show raw number
  const handleFocus = useCallback(() => {
    setIsFocused(true);
    if (numericValue !== null) {
      // Show raw number without formatting for editing
      setDisplayValue(String(numericValue));
    }
    inputRef.current?.select();
  }, [numericValue]);

  // Handle increment/decrement
  const handleStep = useCallback((direction: 1 | -1) => {
    const current = numericValue ?? 0;
    let newValue = current + (step * direction);

    if (!allowNegative && newValue < 0) {
      newValue = 0;
    }

    newValue = clampValue(newValue);

    if (precision !== undefined) {
      newValue = parseFloat(newValue.toFixed(precision));
    }

    setNumericValue(newValue);
    setDisplayValue(isFocused ? String(newValue) : formatNumber(newValue));
    onValueChange(newValue);
  }, [numericValue, step, allowNegative, clampValue, precision, isFocused, onValueChange]);

  // Handle keyboard
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        handleStep(1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        handleStep(-1);
        break;
      case 'Enter':
        handleBlur();
        stopEditing();
        break;
      case 'Escape':
        stopEditing(true);
        break;
      case 'Tab':
        handleBlur();
        stopEditing();
        break;
    }
  }, [handleStep, handleBlur, stopEditing]);

  // Prevent invalid characters
  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    const char = e.key;

    // Allow control keys
    if (e.ctrlKey || e.metaKey) return;

    // Allow navigation keys
    if (['ArrowLeft', 'ArrowRight', 'Backspace', 'Delete', 'Tab', 'Enter', 'Escape'].includes(char)) {
      return;
    }

    // Allow digits
    if (/\d/.test(char)) return;

    // Allow decimal separator (once)
    if (char === '.' || char === decimalSeparator) {
      if (displayValue.includes('.') || displayValue.includes(decimalSeparator)) {
        e.preventDefault();
      }
      return;
    }

    // Allow minus at start (if negative allowed)
    if (char === '-' && allowNegative) {
      if (inputRef.current?.selectionStart !== 0 || displayValue.includes('-')) {
        e.preventDefault();
      }
      return;
    }

    // Block everything else
    e.preventDefault();
  }, [displayValue, decimalSeparator, allowNegative]);

  // Validation state
  const validationState = useMemo(() => {
    if (numericValue === null) return null;
    if (min !== undefined && numericValue < min) return 'min';
    if (max !== undefined && numericValue > max) return 'max';
    return 'valid';
  }, [numericValue, min, max]);

  // Focus on mount
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <div className="og-numeric-editor">
      {prefix && !isFocused && (
        <span className="og-numeric-prefix">{prefix}</span>
      )}

      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        className={`og-numeric-input ${validationState === 'min' || validationState === 'max' ? 'og-numeric-invalid' : ''}`}
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onKeyPress={handleKeyPress}
        placeholder={placeholder}
      />

      {suffix && !isFocused && (
        <span className="og-numeric-suffix">{suffix}</span>
      )}

      {showButtons && (
        <div className="og-numeric-buttons">
          <button
            type="button"
            className="og-numeric-btn og-numeric-btn-up"
            onClick={() => handleStep(1)}
            tabIndex={-1}
            disabled={max !== undefined && (numericValue ?? 0) >= max}
          >
            ▲
          </button>
          <button
            type="button"
            className="og-numeric-btn og-numeric-btn-down"
            onClick={() => handleStep(-1)}
            tabIndex={-1}
            disabled={min !== undefined && (numericValue ?? 0) <= min}
          >
            ▼
          </button>
        </div>
      )}

      {validationState === 'min' && min !== undefined && (
        <div className="og-numeric-error">Min: {min}</div>
      )}
      {validationState === 'max' && max !== undefined && (
        <div className="og-numeric-error">Max: {max}</div>
      )}
    </div>
  );
}

export default NumericEditor;
