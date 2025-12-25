// ============================================================================
// Memoized Cell Hook - Optimized Cell Rendering
// ============================================================================

import { useMemo, useCallback, useRef, useEffect } from 'react';
import type { RowNode, ColumnDef, GridApi, ColumnApi } from '../types';
import { formatValue } from '../utils';

interface MemoizedCellState {
  value: any;
  formattedValue: string | React.ReactNode;
  cellStyle: React.CSSProperties;
  cellClass: string;
  isEditable: boolean;
  isSelected: boolean;
  validationErrors: string[];
}

interface UseMemoizedCellParams<T = any> {
  node: RowNode<T>;
  column: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  rowIndex: number;
  colIndex: number;
  isInSelectedRange: boolean;
  context?: any;
}

/**
 * Highly optimized hook for cell value computation and memoization.
 * Uses stable references and avoids unnecessary recalculations.
 */
export function useMemoizedCell<T = any>({
  node,
  column,
  api,
  columnApi,
  rowIndex,
  colIndex: _colIndex,
  isInSelectedRange,
  context,
}: UseMemoizedCellParams<T>): MemoizedCellState {
  void _colIndex; // Available for future column-index-based features
  // Track previous values for comparison
  const prevValueRef = useRef<any>(undefined);
  const prevFormattedRef = useRef<string | React.ReactNode>('');

  // Extract raw value with valueGetter support
  const value = useMemo(() => {
    const data = node.data as Record<string, any>;

    if (column.valueGetter) {
      return column.valueGetter({
        data: node.data,
        node,
        column,
        colDef: column,
        api,
        columnApi,
        context,
        getValue: (field: string) => data[field],
      });
    }

    return data[column.field];
  }, [node.data, column.field, column.valueGetter, node, api, columnApi, context]);

  // Format value only when raw value changes
  const formattedValue = useMemo(() => {
    // Skip expensive formatting if value hasn't changed
    if (value === prevValueRef.current && prevFormattedRef.current !== '') {
      return prevFormattedRef.current;
    }

    let formatted: string | React.ReactNode;

    if (column.valueFormatter) {
      formatted = column.valueFormatter({
        value,
        data: node.data,
        node,
        column,
        colDef: column,
        api,
        columnApi,
        context,
      });
    } else {
      formatted = formatValue(value, column, node, api, columnApi);
    }

    prevValueRef.current = value;
    prevFormattedRef.current = formatted;

    return formatted;
  }, [value, column, node, api, columnApi, context]);

  // Compute cell style with memoization
  const cellStyle = useMemo(() => {
    let style: React.CSSProperties = {};

    if (column.cellStyle) {
      if (typeof column.cellStyle === 'function') {
        style = column.cellStyle({
          value,
          data: node.data,
          node,
          column,
          colDef: column,
          api,
          columnApi,
          context,
          rowIndex,
        }) || {};
      } else {
        style = column.cellStyle;
      }
    }

    return style;
  }, [value, column.cellStyle, node.data, rowIndex, api, columnApi, context]);

  // Compute cell class with memoization
  const cellClass = useMemo(() => {
    const classes: string[] = ['og-cell'];

    if (column.cellClass) {
      if (typeof column.cellClass === 'function') {
        const result = column.cellClass({
          value,
          data: node.data,
          node,
          column,
          colDef: column,
          api,
          columnApi,
          context,
          rowIndex,
        });
        if (result) {
          classes.push(...(Array.isArray(result) ? result : [result]));
        }
      } else if (Array.isArray(column.cellClass)) {
        classes.push(...column.cellClass);
      } else {
        classes.push(column.cellClass);
      }
    }

    if (isInSelectedRange) {
      classes.push('og-cell-range-selected');
    }

    if (column.type) {
      classes.push(`og-cell-type-${column.type}`);
    }

    return classes.join(' ');
  }, [value, column.cellClass, column.type, node.data, rowIndex, isInSelectedRange, api, columnApi, context]);

  // Check if cell is editable
  const isEditable = useMemo(() => {
    if (node.group) return false;

    if (typeof column.editable === 'function') {
      return column.editable({
        data: node.data,
        node,
        column,
        colDef: column,
        rowIndex,
        api,
        columnApi,
        context,
      });
    }

    return column.editable === true;
  }, [column.editable, node.group, node.data, api, columnApi, context]);

  // Validation errors (placeholder - validation rules can be added via column.cellEditorParams)
  const validationErrors = useMemo(() => {
    // Validation will be handled by the validation system when editing
    return [] as string[];
  }, []);

  return {
    value,
    formattedValue,
    cellStyle,
    cellClass,
    isEditable,
    isSelected: isInSelectedRange,
    validationErrors,
  };
}

// ============================================================================
// Row Memoization Comparator
// ============================================================================

/**
 * Custom equality function for React.memo on Row components.
 * Performs shallow comparison on critical props to avoid unnecessary re-renders.
 */
export function rowPropsAreEqual<T>(
  prevProps: {
    node: RowNode<T>;
    rowIndex: number;
    columnWidths: Map<string, number>;
    isSelected: boolean;
    isExpanded: boolean;
    editingColField?: string;
  },
  nextProps: {
    node: RowNode<T>;
    rowIndex: number;
    columnWidths: Map<string, number>;
    isSelected: boolean;
    isExpanded: boolean;
    editingColField?: string;
  }
): boolean {
  // Quick reference check
  if (prevProps === nextProps) return true;

  // Check row identity
  if (prevProps.node.id !== nextProps.node.id) return false;
  if (prevProps.rowIndex !== nextProps.rowIndex) return false;

  // Check data reference (if data object changed, re-render)
  if (prevProps.node.data !== nextProps.node.data) return false;

  // Check selection state
  if (prevProps.isSelected !== nextProps.isSelected) return false;

  // Check expansion state
  if (prevProps.isExpanded !== nextProps.isExpanded) return false;

  // Check editing state
  if (prevProps.editingColField !== nextProps.editingColField) return false;

  // Check column widths (shallow compare)
  if (prevProps.columnWidths !== nextProps.columnWidths) {
    if (prevProps.columnWidths.size !== nextProps.columnWidths.size) return false;

    for (const [key, value] of prevProps.columnWidths) {
      if (nextProps.columnWidths.get(key) !== value) return false;
    }
  }

  return true;
}

// ============================================================================
// Cell Memoization Comparator
// ============================================================================

/**
 * Custom equality function for React.memo on Cell components.
 */
export function cellPropsAreEqual<T>(
  prevProps: {
    node: RowNode<T>;
    column: ColumnDef<T>;
    width: number;
    isEditing: boolean;
    isInRange: boolean;
    rowIndex: number;
    colIndex: number;
  },
  nextProps: {
    node: RowNode<T>;
    column: ColumnDef<T>;
    width: number;
    isEditing: boolean;
    isInRange: boolean;
    rowIndex: number;
    colIndex: number;
  }
): boolean {
  if (prevProps === nextProps) return true;

  // Check identity
  if (prevProps.node.id !== nextProps.node.id) return false;
  if (prevProps.column.field !== nextProps.column.field) return false;

  // Check data for this specific field
  const prevValue = (prevProps.node.data as Record<string, any>)[prevProps.column.field];
  const nextValue = (nextProps.node.data as Record<string, any>)[nextProps.column.field];
  if (prevValue !== nextValue) return false;

  // Check dimensions
  if (prevProps.width !== nextProps.width) return false;

  // Check states
  if (prevProps.isEditing !== nextProps.isEditing) return false;
  if (prevProps.isInRange !== nextProps.isInRange) return false;

  // Check position
  if (prevProps.rowIndex !== nextProps.rowIndex) return false;
  if (prevProps.colIndex !== nextProps.colIndex) return false;

  return true;
}

// ============================================================================
// Debounced Value Hook
// ============================================================================

/**
 * Hook that debounces a value for expensive operations.
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    timeoutRef.current = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [value, delay]);

  return debouncedValue;
}

import { useState } from 'react';

// ============================================================================
// Throttled Callback Hook
// ============================================================================

/**
 * Hook that throttles a callback function.
 */
export function useThrottledCallback<T extends (...args: any[]) => any>(
  callback: T,
  delay: number
): T {
  const lastRun = useRef(Date.now());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  return useCallback((...args: Parameters<T>) => {
    const now = Date.now();
    const elapsed = now - lastRun.current;

    if (elapsed >= delay) {
      lastRun.current = now;
      callback(...args);
    } else {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        lastRun.current = Date.now();
        callback(...args);
      }, delay - elapsed);
    }
  }, [callback, delay]) as T;
}
