// ============================================================================
// Validation Display - Error Tooltip/Indicator Component
// ============================================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { ValidationError, ValidationResult } from './Validator';

// ============================================================================
// Types
// ============================================================================

export interface ValidationDisplayProps {
  /** Validation result to display */
  result?: ValidationResult;
  /** Validation errors to display */
  errors?: ValidationError[];
  /** Show as tooltip on hover */
  mode?: 'tooltip' | 'inline' | 'icon' | 'badge';
  /** Position for tooltip */
  position?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
  /** Children to wrap */
  children?: React.ReactNode;
  /** Additional class name */
  className?: string;
  /** Maximum errors to show */
  maxErrors?: number;
  /** Show warnings */
  showWarnings?: boolean;
  /** Custom icon */
  icon?: React.ReactNode;
  /** Animation enabled */
  animated?: boolean;
}

export interface ValidationTooltipProps {
  errors: ValidationError[];
  warnings?: ValidationError[];
  position: 'top' | 'bottom' | 'left' | 'right';
  visible: boolean;
  targetRef: React.RefObject<HTMLElement | null>;
  maxErrors?: number;
}

// ============================================================================
// Validation Display Component
// ============================================================================

export function ValidationDisplay({
  result,
  errors: propErrors,
  mode = 'tooltip',
  position = 'auto',
  children,
  className,
  maxErrors = 3,
  showWarnings = true,
  icon,
  animated = true,
}: ValidationDisplayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState<'top' | 'bottom' | 'left' | 'right'>('top');

  // Combine errors from result and props
  const errors = useMemo(() => {
    if (propErrors) return propErrors;
    if (result) return result.errors;
    return [];
  }, [propErrors, result]);

  const warnings = useMemo(() => {
    if (!showWarnings) return [];
    if (result) return result.warnings;
    return [];
  }, [result, showWarnings]);

  const hasErrors = errors.length > 0;
  const hasWarnings = warnings.length > 0;
  const hasValidation = hasErrors || hasWarnings;

  // Calculate tooltip position
  useEffect(() => {
    if (position !== 'auto' || !containerRef.current) {
      setTooltipPosition(position === 'auto' ? 'top' : position);
      return;
    }

    const rect = containerRef.current.getBoundingClientRect();
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    // Prefer top, but switch to bottom if too close to top
    if (rect.top < 100) {
      setTooltipPosition('bottom');
    } else if (rect.bottom > viewport.height - 100) {
      setTooltipPosition('top');
    } else if (rect.left < 150) {
      setTooltipPosition('right');
    } else if (rect.right > viewport.width - 150) {
      setTooltipPosition('left');
    } else {
      setTooltipPosition('top');
    }
  }, [position, isHovered]);

  // Render different modes
  if (!hasValidation) {
    return <>{children}</>;
  }

  const severityClass = hasErrors ? 'og-validation-error' : 'og-validation-warning';
  const animationClass = animated ? 'og-validation-animated' : '';

  switch (mode) {
    case 'tooltip':
      return (
        <div
          ref={containerRef}
          className={`og-validation-container ${severityClass} ${animationClass} ${className || ''}`}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {children}
          {isHovered && (
            <ValidationTooltip
              errors={errors}
              warnings={warnings}
              position={tooltipPosition}
              visible={isHovered}
              targetRef={containerRef}
              maxErrors={maxErrors}
            />
          )}
        </div>
      );

    case 'inline':
      return (
        <div className={`og-validation-inline ${severityClass} ${animationClass} ${className || ''}`}>
          {children}
          <div className="og-validation-messages">
            {errors.slice(0, maxErrors).map((error, i) => (
              <div key={i} className="og-validation-message og-validation-message-error">
                {error.message}
              </div>
            ))}
            {warnings.slice(0, maxErrors - errors.length).map((warning, i) => (
              <div key={`w${i}`} className="og-validation-message og-validation-message-warning">
                {warning.message}
              </div>
            ))}
          </div>
        </div>
      );

    case 'icon':
      return (
        <div
          ref={containerRef}
          className={`og-validation-icon-container ${severityClass} ${animationClass} ${className || ''}`}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {children}
          <span className="og-validation-icon">
            {icon || (hasErrors ? '⚠' : 'ℹ')}
          </span>
          {isHovered && (
            <ValidationTooltip
              errors={errors}
              warnings={warnings}
              position={tooltipPosition}
              visible={isHovered}
              targetRef={containerRef}
              maxErrors={maxErrors}
            />
          )}
        </div>
      );

    case 'badge':
      return (
        <div className={`og-validation-badge-container ${severityClass} ${animationClass} ${className || ''}`}>
          {children}
          <span className="og-validation-badge">
            {errors.length + warnings.length}
          </span>
        </div>
      );

    default:
      return <>{children}</>;
  }
}

// ============================================================================
// Validation Tooltip Component
// ============================================================================

function ValidationTooltip({
  errors,
  warnings = [],
  position,
  visible,
  maxErrors = 3,
}: ValidationTooltipProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (visible) {
      requestAnimationFrame(() => setMounted(true));
    } else {
      setMounted(false);
    }
  }, [visible]);

  if (!visible) return null;

  const displayErrors = errors.slice(0, maxErrors);
  const displayWarnings = warnings.slice(0, Math.max(0, maxErrors - errors.length));
  const remaining = errors.length + warnings.length - displayErrors.length - displayWarnings.length;

  return (
    <div
      className={`og-validation-tooltip og-validation-tooltip-${position} ${mounted ? 'og-validation-tooltip-visible' : ''}`}
      role="tooltip"
    >
      <div className="og-validation-tooltip-content">
        {displayErrors.map((error, i) => (
          <div key={i} className="og-validation-tooltip-item og-validation-tooltip-error">
            <span className="og-validation-tooltip-icon">✕</span>
            <span className="og-validation-tooltip-message">{error.message}</span>
          </div>
        ))}
        {displayWarnings.map((warning, i) => (
          <div key={`w${i}`} className="og-validation-tooltip-item og-validation-tooltip-warning">
            <span className="og-validation-tooltip-icon">⚠</span>
            <span className="og-validation-tooltip-message">{warning.message}</span>
          </div>
        ))}
        {remaining > 0 && (
          <div className="og-validation-tooltip-more">
            +{remaining} more issue{remaining > 1 ? 's' : ''}
          </div>
        )}
      </div>
      <div className="og-validation-tooltip-arrow" />
    </div>
  );
}

// ============================================================================
// Validation Summary Component
// ============================================================================

export interface ValidationSummaryProps {
  /** Map of field names to validation results */
  results: Map<string, ValidationResult>;
  /** Show field names */
  showFieldNames?: boolean;
  /** Collapsible */
  collapsible?: boolean;
  /** Initially collapsed */
  defaultCollapsed?: boolean;
  /** Title */
  title?: string;
  /** On error click handler */
  onErrorClick?: (field: string, error: ValidationError) => void;
}

export function ValidationSummary({
  results,
  showFieldNames = true,
  collapsible = false,
  defaultCollapsed = false,
  title = 'Validation Errors',
  onErrorClick,
}: ValidationSummaryProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  // Collect all errors
  const allErrors: Array<{ field: string; error: ValidationError }> = [];
  const allWarnings: Array<{ field: string; error: ValidationError }> = [];

  for (const [field, result] of results) {
    for (const error of result.errors) {
      allErrors.push({ field, error });
    }
    for (const warning of result.warnings) {
      allWarnings.push({ field, error: warning });
    }
  }

  if (allErrors.length === 0 && allWarnings.length === 0) {
    return null;
  }

  return (
    <div className="og-validation-summary">
      <div
        className={`og-validation-summary-header ${collapsible ? 'og-validation-summary-collapsible' : ''}`}
        onClick={() => collapsible && setCollapsed(!collapsed)}
      >
        <span className="og-validation-summary-icon">⚠</span>
        <span className="og-validation-summary-title">{title}</span>
        <span className="og-validation-summary-count">
          {allErrors.length} error{allErrors.length !== 1 ? 's' : ''}
          {allWarnings.length > 0 && `, ${allWarnings.length} warning${allWarnings.length !== 1 ? 's' : ''}`}
        </span>
        {collapsible && (
          <span className="og-validation-summary-toggle">
            {collapsed ? '▶' : '▼'}
          </span>
        )}
      </div>

      {!collapsed && (
        <ul className="og-validation-summary-list">
          {allErrors.map(({ field, error }, i) => (
            <li
              key={`e${i}`}
              className="og-validation-summary-item og-validation-summary-error"
              onClick={() => onErrorClick?.(field, error)}
            >
              {showFieldNames && (
                <span className="og-validation-summary-field">{field}:</span>
              )}
              <span className="og-validation-summary-message">{error.message}</span>
            </li>
          ))}
          {allWarnings.map(({ field, error }, i) => (
            <li
              key={`w${i}`}
              className="og-validation-summary-item og-validation-summary-warning"
              onClick={() => onErrorClick?.(field, error)}
            >
              {showFieldNames && (
                <span className="og-validation-summary-field">{field}:</span>
              )}
              <span className="og-validation-summary-message">{error.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ============================================================================
// Hook for validation state
// ============================================================================

export function useValidationState(initialErrors: ValidationError[] = []) {
  const [errors, setErrors] = useState<ValidationError[]>(initialErrors);
  const [touched, setTouched] = useState(false);

  const addError = useCallback((error: ValidationError) => {
    setErrors(prev => [...prev, error]);
  }, []);

  const removeError = useCallback((field: string, rule?: string) => {
    setErrors(prev => prev.filter(e =>
      e.field !== field || (rule && e.rule !== rule)
    ));
  }, []);

  const clearErrors = useCallback(() => {
    setErrors([]);
  }, []);

  const markTouched = useCallback(() => {
    setTouched(true);
  }, []);

  const hasErrors = errors.length > 0;
  const showErrors = touched && hasErrors;

  return {
    errors,
    setErrors,
    addError,
    removeError,
    clearErrors,
    touched,
    markTouched,
    hasErrors,
    showErrors,
  };
}

export default ValidationDisplay;
