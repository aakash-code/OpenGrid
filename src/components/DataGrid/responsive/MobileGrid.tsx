// ============================================================================
// Mobile Grid - Card Layout for Mobile Devices
// ============================================================================

import React, { useCallback, useMemo, memo } from 'react';
import type { RowNode, ColumnDef, GridApi, ColumnApi } from '../types';

// ============================================================================
// Types
// ============================================================================

export interface MobileGridProps<T = any> {
  /** Row data to display */
  rows: RowNode<T>[];
  /** Column definitions */
  columns: ColumnDef<T>[];
  /** Grid API */
  api: GridApi<T>;
  /** Column API */
  columnApi: ColumnApi;
  /** Selected node IDs */
  selectedNodes: Set<string>;
  /** Primary field to show as card title */
  primaryField?: string;
  /** Secondary field to show as subtitle */
  secondaryField?: string;
  /** Fields to always show in card */
  alwaysShowFields?: string[];
  /** Maximum fields to show in collapsed card */
  maxCollapsedFields?: number;
  /** Enable swipe actions */
  enableSwipeActions?: boolean;
  /** Left swipe action */
  onSwipeLeft?: (node: RowNode<T>) => void;
  /** Right swipe action */
  onSwipeRight?: (node: RowNode<T>) => void;
  /** Custom card renderer */
  cardRenderer?: (props: MobileCardProps<T>) => React.ReactNode;
  /** On card click */
  onCardClick?: (node: RowNode<T>) => void;
  /** On card long press */
  onCardLongPress?: (node: RowNode<T>) => void;
  /** Context */
  context?: any;
}

export interface MobileCardProps<T = any> {
  node: RowNode<T>;
  columns: ColumnDef<T>[];
  isSelected: boolean;
  isExpanded: boolean;
  primaryField?: string;
  secondaryField?: string;
  visibleFields: string[];
  onToggleExpand: () => void;
  onSelect: () => void;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context?: any;
}

// ============================================================================
// Mobile Grid Component
// ============================================================================

export function MobileGrid<T = any>({
  rows,
  columns,
  api,
  columnApi,
  selectedNodes,
  primaryField,
  secondaryField,
  alwaysShowFields = [],
  maxCollapsedFields = 4,
  enableSwipeActions = false,
  onSwipeLeft,
  onSwipeRight,
  cardRenderer,
  onCardClick,
  onCardLongPress,
  context,
}: MobileGridProps<T>) {
  // Determine primary field (first visible column if not specified)
  const effectivePrimaryField = useMemo(() => {
    if (primaryField) return primaryField;
    return columns[0]?.field || '';
  }, [primaryField, columns]);

  // Fields to show in collapsed view
  const collapsedFields = useMemo(() => {
    const fields = new Set<string>(alwaysShowFields);

    // Add first few columns
    for (const col of columns) {
      if (fields.size >= maxCollapsedFields) break;
      if (col.field !== effectivePrimaryField && col.field !== secondaryField) {
        fields.add(col.field);
      }
    }

    return Array.from(fields);
  }, [columns, alwaysShowFields, maxCollapsedFields, effectivePrimaryField, secondaryField]);

  return (
    <div className="og-mobile-grid">
      {rows.map((node, index) => (
        <MobileCard
          key={node.id}
          node={node}
          columns={columns}
          isSelected={selectedNodes.has(node.id)}
          primaryField={effectivePrimaryField}
          secondaryField={secondaryField}
          visibleFields={collapsedFields}
          api={api}
          columnApi={columnApi}
          context={context}
          enableSwipeActions={enableSwipeActions}
          onSwipeLeft={onSwipeLeft}
          onSwipeRight={onSwipeRight}
          cardRenderer={cardRenderer}
          onCardClick={onCardClick}
          onCardLongPress={onCardLongPress}
          index={index}
        />
      ))}

      {rows.length === 0 && (
        <div className="og-mobile-grid-empty">
          No data to display
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Mobile Card Component
// ============================================================================

interface InternalMobileCardProps<T> extends Omit<MobileCardProps<T>, 'isExpanded' | 'onToggleExpand' | 'onSelect'> {
  enableSwipeActions?: boolean;
  onSwipeLeft?: (node: RowNode<T>) => void;
  onSwipeRight?: (node: RowNode<T>) => void;
  cardRenderer?: (props: MobileCardProps<T>) => React.ReactNode;
  onCardClick?: (node: RowNode<T>) => void;
  onCardLongPress?: (node: RowNode<T>) => void;
  index: number;
}

const MobileCard = memo(function MobileCard<T>({
  node,
  columns,
  isSelected,
  primaryField,
  secondaryField,
  visibleFields,
  api,
  columnApi,
  context,
  enableSwipeActions,
  onSwipeLeft,
  onSwipeRight,
  cardRenderer,
  onCardClick,
  onCardLongPress,
  index,
}: InternalMobileCardProps<T>) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [swipeOffset, setSwipeOffset] = React.useState(0);
  const touchStartRef = React.useRef<{ x: number; y: number; time: number } | null>(null);
  const longPressTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const data = node.data as Record<string, any>;

  // Get column by field
  const getColumn = useCallback((field: string) => {
    return columns.find(c => c.field === field);
  }, [columns]);

  // Format value
  const formatValue = useCallback((field: string, value: any) => {
    const col = getColumn(field);
    if (!col) return String(value ?? '');

    if (col.valueFormatter) {
      return col.valueFormatter({
        value,
        data: node.data,
        node,
        column: col,
        colDef: col,
        api,
        columnApi,
        context,
      });
    }

    if (value === null || value === undefined) return '-';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (value instanceof Date) return value.toLocaleDateString();
    return String(value);
  }, [getColumn, node, api, columnApi, context]);

  // Handle touch events for swipe
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };

    // Start long press timer
    if (onCardLongPress) {
      longPressTimeoutRef.current = setTimeout(() => {
        onCardLongPress(node);
      }, 500);
    }
  }, [node, onCardLongPress]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current || !enableSwipeActions) return;

    // Cancel long press on move
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }

    const deltaX = e.touches[0].clientX - touchStartRef.current.x;
    const deltaY = e.touches[0].clientY - touchStartRef.current.y;

    // Only handle horizontal swipes
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      e.preventDefault();
      setSwipeOffset(deltaX);
    }
  }, [enableSwipeActions]);

  const handleTouchEnd = useCallback(() => {
    // Cancel long press timer
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }

    if (enableSwipeActions && Math.abs(swipeOffset) > 100) {
      if (swipeOffset > 0 && onSwipeRight) {
        onSwipeRight(node);
      } else if (swipeOffset < 0 && onSwipeLeft) {
        onSwipeLeft(node);
      }
    }

    setSwipeOffset(0);
    touchStartRef.current = null;
  }, [enableSwipeActions, swipeOffset, onSwipeLeft, onSwipeRight, node]);

  // Handle card click
  const handleClick = useCallback(() => {
    onCardClick?.(node);
  }, [onCardClick, node]);

  // Handle expand toggle
  const handleToggleExpand = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  // Handle select
  const handleSelect = useCallback(() => {
    if (isSelected) {
      api.deselectNode(node);
    } else {
      api.selectNode(node, true);
    }
  }, [api, node, isSelected]);

  // Custom renderer
  if (cardRenderer) {
    return (
      <>
        {cardRenderer({
          node,
          columns,
          isSelected,
          isExpanded,
          primaryField,
          secondaryField,
          visibleFields,
          onToggleExpand: handleToggleExpand,
          onSelect: handleSelect,
          api,
          columnApi,
          context,
        })}
      </>
    );
  }

  // Fields to show
  const fieldsToShow = isExpanded
    ? columns.map(c => c.field)
    : visibleFields;

  return (
    <div
      className={`og-mobile-card ${isSelected ? 'og-mobile-card-selected' : ''}`}
      style={{
        transform: `translateX(${swipeOffset}px)`,
        transition: swipeOffset === 0 ? 'transform 0.2s ease-out' : 'none',
      }}
      onClick={handleClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Selection checkbox */}
      <div className="og-mobile-card-checkbox">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={handleSelect}
          onClick={(e) => e.stopPropagation()}
        />
      </div>

      {/* Card content */}
      <div className="og-mobile-card-content">
        {/* Header */}
        <div className="og-mobile-card-header">
          <h3 className="og-mobile-card-title">
            {formatValue(primaryField || '', data[primaryField || ''])}
          </h3>
          {secondaryField && (
            <p className="og-mobile-card-subtitle">
              {formatValue(secondaryField, data[secondaryField])}
            </p>
          )}
        </div>

        {/* Fields */}
        <div className="og-mobile-card-fields">
          {fieldsToShow
            .filter(f => f !== primaryField && f !== secondaryField)
            .map(field => {
              const col = getColumn(field);
              if (!col) return null;

              return (
                <div key={field} className="og-mobile-card-field">
                  <span className="og-mobile-card-field-label">
                    {col.headerName}
                  </span>
                  <span className="og-mobile-card-field-value">
                    {formatValue(field, data[field])}
                  </span>
                </div>
              );
            })}
        </div>

        {/* Expand toggle */}
        {columns.length > visibleFields.length + 2 && (
          <button
            className="og-mobile-card-expand"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleExpand();
            }}
          >
            {isExpanded ? 'Show less' : `Show ${columns.length - visibleFields.length - 2} more fields`}
          </button>
        )}
      </div>

      {/* Row index indicator */}
      <div className="og-mobile-card-index">
        #{index + 1}
      </div>
    </div>
  );
}) as <T>(props: InternalMobileCardProps<T>) => React.ReactElement;

// ============================================================================
// Mobile Grid Styles (CSS-in-JS for reference)
// ============================================================================

export const mobileGridStyles = `
.og-mobile-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
}

.og-mobile-grid-empty {
  padding: 32px;
  text-align: center;
  color: var(--og-color-text-secondary, #666);
}

.og-mobile-card {
  display: flex;
  background: var(--og-color-bg-primary, #fff);
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  user-select: none;
}

.og-mobile-card-selected {
  border-left: 3px solid var(--og-color-primary, #1890ff);
  background: var(--og-color-bg-selected, #e6f7ff);
}

.og-mobile-card-checkbox {
  display: flex;
  align-items: flex-start;
  padding: 12px 8px 12px 12px;
}

.og-mobile-card-content {
  flex: 1;
  padding: 12px 12px 12px 0;
  min-width: 0;
}

.og-mobile-card-header {
  margin-bottom: 8px;
}

.og-mobile-card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--og-color-text-primary, #333);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.og-mobile-card-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--og-color-text-secondary, #666);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.og-mobile-card-fields {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.og-mobile-card-field {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.og-mobile-card-field-label {
  font-size: 11px;
  color: var(--og-color-text-tertiary, #999);
  text-transform: uppercase;
  margin-bottom: 2px;
}

.og-mobile-card-field-value {
  font-size: 14px;
  color: var(--og-color-text-primary, #333);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.og-mobile-card-expand {
  margin-top: 8px;
  padding: 8px;
  width: 100%;
  border: none;
  background: var(--og-color-bg-secondary, #f5f5f5);
  border-radius: 4px;
  color: var(--og-color-primary, #1890ff);
  font-size: 13px;
  cursor: pointer;
}

.og-mobile-card-index {
  display: flex;
  align-items: flex-start;
  padding: 12px 12px 12px 0;
  font-size: 12px;
  color: var(--og-color-text-tertiary, #999);
}
`;

export default MobileGrid;
