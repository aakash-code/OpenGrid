import React, { useCallback, useState, useRef, useEffect, useMemo, memo } from 'react';
import { useGrid } from '../context/GridContext';
import { formatValue } from '../utils';
import type { RowNode, ColumnDef } from '../types';
import clsx from 'clsx';

interface CellProps<T = any> {
  node: RowNode<T>;
  column: ColumnDef<T>;
  colIndex: number;
  rowIndex: number;
  width: number;
  isEditing: boolean;
}

export const Cell = memo(function Cell<T = any>({
  node,
  column,
  colIndex,
  rowIndex,
  width,
  isEditing,
}: CellProps<T>) {
  const { state, dispatch, options, api, columnApi } = useGrid<T>();
  const cellRef = useRef<HTMLDivElement>(null);
  const [flashClass, setFlashClass] = useState<string | null>(null);

  // Get cell value
  const value = useMemo(() => {
    if (column.valueGetter) {
      return column.valueGetter({
        data: node.data,
        node,
        column,
        colDef: column,
        api,
        columnApi,
        context: options.context,
        getValue: (field) => node.data[field as keyof T],
      });
    }
    return node.data[column.field as keyof T];
  }, [node.data, column, api, columnApi, options.context]);

  // Format value
  const formattedValue = useMemo(() => {
    return formatValue(value, column, node, api, columnApi);
  }, [value, column, node, api, columnApi]);

  // Calculate cell class
  const cellClass = useMemo(() => {
    const classes = ['og-cell'];

    if (typeof column.cellClass === 'function') {
      const customClass = column.cellClass({
        value,
        data: node.data,
        node,
        column,
        colDef: column,
        rowIndex,
        api,
        columnApi,
        context: options.context,
      });
      if (customClass) classes.push(customClass);
    } else if (column.cellClass) {
      classes.push(column.cellClass);
    }

    return classes;
  }, [column, value, node, rowIndex, api, columnApi, options.context]);

  // Calculate cell style
  const cellStyle = useMemo(() => {
    let style: React.CSSProperties = { width, minWidth: column.minWidth, maxWidth: column.maxWidth };

    if (typeof column.cellStyle === 'function') {
      const customStyle = column.cellStyle({
        value,
        data: node.data,
        node,
        column,
        colDef: column,
        rowIndex,
        api,
        columnApi,
        context: options.context,
      });
      if (customStyle) style = { ...style, ...customStyle };
    } else if (column.cellStyle) {
      style = { ...style, ...column.cellStyle };
    }

    return style;
  }, [width, column, value, node, rowIndex, api, columnApi, options.context]);

  // Check if cell is in range selection
  const isInRange = useMemo(() => {
    return state.cellRanges.some(range => {
      const minRow = Math.min(range.startRow.rowIndex, range.endRow.rowIndex);
      const maxRow = Math.max(range.startRow.rowIndex, range.endRow.rowIndex);
      const inRowRange = rowIndex >= minRow && rowIndex <= maxRow;
      const inColRange = range.columns.some(c => c.field === column.field);
      return inRowRange && inColRange;
    });
  }, [state.cellRanges, rowIndex, column.field]);

  // Check if cell is focused
  const isFocused = state.focusedCell?.rowIndex === rowIndex &&
    state.focusedCell?.column.field === column.field;

  // Handle cell click
  const handleClick = useCallback((e: React.MouseEvent) => {
    // Set focused cell
    dispatch({
      type: 'SET_FOCUSED_CELL',
      payload: { rowIndex, column, rowPinned: null },
    });

    // Handle range selection with shift
    if (options.enableRangeSelection && e.shiftKey && state.focusedCell) {
      const startRow = state.focusedCell.rowIndex;
      const startCol = state.displayedColumns.findIndex(c => c.field === state.focusedCell!.column.field);
      const endCol = state.displayedColumns.findIndex(c => c.field === column.field);

      const columns = state.displayedColumns.slice(
        Math.min(startCol, endCol),
        Math.max(startCol, endCol) + 1
      );

      dispatch({
        type: 'ADD_CELL_RANGE',
        payload: {
          id: `range-${Date.now()}`,
          startRow: { rowIndex: startRow, rowPinned: null },
          endRow: { rowIndex, rowPinned: null },
          columns,
          startColumn: columns[0],
        },
      });
    }

    options.onCellClicked?.({
      type: 'cellClicked',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      value,
      event: e.nativeEvent,
      api,
      columnApi,
      context: options.context,
    });
  }, [dispatch, rowIndex, column, options, state.focusedCell, state.displayedColumns, node, value, api, columnApi]);

  // Handle cell double click (start editing)
  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    if (column.editable !== false && (typeof column.editable !== 'function' || column.editable({
      data: node.data,
      node,
      column,
      colDef: column,
      rowIndex,
      api,
      columnApi,
      context: options.context,
    }))) {
      dispatch({
        type: 'SET_EDITING_CELL',
        payload: { rowIndex, column, rowPinned: null },
      });

      options.onCellEditingStarted?.({
        type: 'cellEditingStarted',
        column,
        colDef: column,
        data: node.data,
        node,
        rowIndex,
        value,
        api,
        columnApi,
        context: options.context,
      });
    }

    options.onCellDoubleClicked?.({
      type: 'cellDoubleClicked',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      value,
      event: e.nativeEvent,
      api,
      columnApi,
      context: options.context,
    });
  }, [column, node, rowIndex, dispatch, options, value, api, columnApi]);

  // Handle context menu
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();

    if (options.preventDefaultOnContextMenu !== false) {
      let items = options.getContextMenuItems?.({
        column,
        node,
        value,
        api,
        columnApi,
        context: options.context,
        defaultItems: ['copy', 'copyWithHeaders', 'paste', 'separator', 'export'],
      }) || [];

      if (column.contextMenuItems) {
        if (typeof column.contextMenuItems === 'function') {
          items = column.contextMenuItems({
            column,
            node,
            value,
            api,
            columnApi,
            context: options.context,
            defaultItems: [],
          });
        } else {
          items = column.contextMenuItems;
        }
      }

      dispatch({
        type: 'SET_CONTEXT_MENU',
        payload: {
          visible: true,
          x: e.clientX,
          y: e.clientY,
          items,
          rowNode: node,
          column,
        },
      });
    }

    options.onCellContextMenu?.({
      type: 'cellContextMenu',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      value,
      event: e.nativeEvent,
      api,
      columnApi,
      context: options.context,
    });
  }, [column, node, value, options, dispatch, api, columnApi, rowIndex]);

  // Flash cell on value change
  useEffect(() => {
    if (options.enableCellChangeFlash) {
      setFlashClass('og-cell-flash');
      const timer = setTimeout(() => setFlashClass(null), 500);
      return () => clearTimeout(timer);
    }
  }, [value, options.enableCellChangeFlash]);

  // Render editing cell
  if (isEditing) {
    return (
      <EditingCell
        node={node}
        column={column}
        colIndex={colIndex}
        rowIndex={rowIndex}
        width={width}
        initialValue={value}
      />
    );
  }

  // Render custom cell renderer
  if (column.cellRenderer) {
    const CellRenderer = column.cellRenderer;
    return (
      <div
        ref={cellRef}
        className={clsx(...cellClass, flashClass, {
          'og-cell-focused': isFocused,
          'og-cell-in-range': isInRange,
        })}
        style={cellStyle}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        data-col-index={colIndex}
        role="gridcell"
        tabIndex={isFocused ? 0 : -1}
      >
        <CellRenderer
          value={value}
          valueFormatted={formattedValue}
          data={node.data}
          node={node}
          column={column}
          colDef={column}
          rowIndex={rowIndex}
          api={api}
          columnApi={columnApi}
          context={options.context}
          eGridCell={cellRef.current!}
          eParentOfValue={cellRef.current!}
          refreshCell={() => {}}
          getValue={() => value}
          setValue={(newValue) => {
            dispatch({
              type: 'UPDATE_CELL_VALUE',
              payload: { nodeId: node.id, field: column.field, value: newValue },
            });
          }}
        />
      </div>
    );
  }

  // Render checkbox selection cell
  if (column.checkboxSelection) {
    const showCheckbox = typeof column.checkboxSelection === 'function'
      ? column.checkboxSelection({
          node,
          data: node.data,
          column,
          colDef: column,
          context: options.context,
          api,
          columnApi,
        })
      : true;

    if (showCheckbox) {
      return (
        <div
          ref={cellRef}
          className={clsx(...cellClass, 'og-cell-checkbox', flashClass, {
            'og-cell-focused': isFocused,
            'og-cell-in-range': isInRange,
          })}
          style={cellStyle}
          onClick={handleClick}
          onContextMenu={handleContextMenu}
          data-col-index={colIndex}
          role="gridcell"
          tabIndex={isFocused ? 0 : -1}
        >
          <input
            type="checkbox"
            checked={state.selectedNodes.has(node.id)}
            onChange={(e) => {
              dispatch({
                type: 'SELECT_NODE',
                payload: { nodeId: node.id, selected: e.target.checked },
              });
            }}
            onClick={(e) => e.stopPropagation()}
          />
          <span className="og-cell-value">{formattedValue}</span>
        </div>
      );
    }
  }

  // Default cell rendering
  return (
    <div
      ref={cellRef}
      className={clsx(...cellClass, flashClass, {
        'og-cell-focused': isFocused,
        'og-cell-in-range': isInRange,
      })}
      style={cellStyle}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      data-col-index={colIndex}
      role="gridcell"
      tabIndex={isFocused ? 0 : -1}
      title={column.tooltipField ? String(node.data[column.tooltipField as keyof T] || '') : undefined}
    >
      <span className="og-cell-value">{formattedValue}</span>
    </div>
  );
});

// ============================================================================
// Editing Cell Component
// ============================================================================

interface EditingCellProps<T = any> {
  node: RowNode<T>;
  column: ColumnDef<T>;
  colIndex: number;
  rowIndex: number;
  width: number;
  initialValue: any;
}

function EditingCell<T = any>({
  node,
  column,
  colIndex,
  rowIndex,
  width,
  initialValue,
}: EditingCellProps<T>) {
  const { dispatch, options, api, columnApi } = useGrid<T>();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Handle save
  const handleSave = useCallback(() => {
    let parsedValue = value;

    if (column.valueParser) {
      parsedValue = column.valueParser({
        oldValue: initialValue,
        newValue: value,
        data: node.data,
        node,
        column,
        colDef: column,
        api,
        columnApi,
        context: options.context,
      });
    }

    dispatch({
      type: 'UPDATE_CELL_VALUE',
      payload: { nodeId: node.id, field: column.field, value: parsedValue },
    });

    dispatch({ type: 'SET_EDITING_CELL', payload: null });

    options.onCellValueChanged?.({
      type: 'cellValueChanged',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      oldValue: initialValue,
      newValue: parsedValue,
      source: 'edit',
      api,
      columnApi,
      context: options.context,
    });

    options.onCellEditingStopped?.({
      type: 'cellEditingStopped',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      value: parsedValue,
      oldValue: initialValue,
      newValue: parsedValue,
      valueChanged: initialValue !== parsedValue,
      api,
      columnApi,
      context: options.context,
    });
  }, [value, initialValue, column, node, rowIndex, dispatch, options, api, columnApi]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    dispatch({ type: 'SET_EDITING_CELL', payload: null });

    options.onCellEditingStopped?.({
      type: 'cellEditingStopped',
      column,
      colDef: column,
      data: node.data,
      node,
      rowIndex,
      value: initialValue,
      oldValue: initialValue,
      newValue: initialValue,
      valueChanged: false,
      api,
      columnApi,
      context: options.context,
    });
  }, [initialValue, column, node, rowIndex, dispatch, options, api, columnApi]);

  // Handle key down
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();

      // Move to next row if enterMovesDown is enabled
      if (options.enterMovesDown || options.enterMovesDownAfterEdit) {
        const nextRowIndex = rowIndex + 1;
        if (nextRowIndex < api.getDisplayedRowCount()) {
          dispatch({
            type: 'SET_EDITING_CELL',
            payload: { rowIndex: nextRowIndex, column, rowPinned: null },
          });
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleSave();

      // Move to next/prev column - handled by grid navigation
    }
  }, [handleSave, handleCancel, options, rowIndex, column, api, dispatch]);

  // Custom cell editor
  if (column.cellEditor) {
    const CellEditor = column.cellEditor;
    return (
      <div
        className="og-cell og-cell-editing"
        style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }}
        data-col-index={colIndex}
      >
        <CellEditor
          value={value}
          data={node.data}
          node={node}
          column={column}
          colDef={column}
          rowIndex={rowIndex}
          api={api}
          columnApi={columnApi}
          context={options.context}
          cellStartedEdit={true}
          charPress={null}
          keyPress={null}
          stopEditing={handleSave}
          onValueChange={setValue}
          eGridCell={null as any}
          parseValue={(v) => column.valueParser ? column.valueParser({
            oldValue: initialValue,
            newValue: v,
            data: node.data,
            node,
            column,
            colDef: column,
            api,
            columnApi,
            context: options.context,
          }) : v}
          formatValue={(v) => formatValue(v, column, node, api, columnApi)}
        />
      </div>
    );
  }

  // Default input editor based on column type
  return (
    <div
      className="og-cell og-cell-editing"
      style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }}
      data-col-index={colIndex}
    >
      {column.type === 'boolean' ? (
        <input
          ref={inputRef as any}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => setValue(e.target.checked)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
        />
      ) : column.type === 'number' || column.type === 'currency' || column.type === 'percentage' ? (
        <input
          ref={inputRef}
          type="number"
          value={value ?? ''}
          onChange={(e) => setValue(e.target.valueAsNumber)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className="og-cell-editor-input"
        />
      ) : column.type === 'date' ? (
        <input
          ref={inputRef}
          type="date"
          value={value instanceof Date ? value.toISOString().split('T')[0] : value ?? ''}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className="og-cell-editor-input"
        />
      ) : (
        <input
          ref={inputRef}
          type="text"
          value={value ?? ''}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          className="og-cell-editor-input"
        />
      )}
    </div>
  );
}
