import { useEffect, useCallback, useMemo, useRef } from 'react';
import { GridProvider, useGrid } from './context/GridContext';
import { VirtualScroller } from './core/VirtualScroller';
import { Header } from './core/Header';
import { Row } from './core/Row';
import { ContextMenu } from './features/contextmenu/ContextMenu';
import { StatusBar, PaginationStatusPanel } from './features/statusbar/StatusBar';
import { ColumnToolPanel } from './panels/column/ColumnToolPanel';
import { FilterToolPanel } from './panels/filter/FilterToolPanel';
import { ChartManager } from './charts/IntegratedChart';
import { handleClipboardKeyboard } from './features/clipboard/Clipboard';
import {
  createRowNodes,
  groupRows,
  createTreeNodes,
  createPivotData,
  sortRows,
  filterRows,
  paginateRows,
  flattenColumnDefs,
  calculateColumnWidths,
} from './utils';
import type { GridOptions, RowNode, AggregationType } from './types';
import clsx from 'clsx';
import './styles/DataGrid.css';

// ============================================================================
// Main DataGrid Component
// ============================================================================

export function DataGrid<T = any>(props: GridOptions<T>) {
  return (
    <GridProvider options={props}>
      <DataGridInner {...props} />
    </GridProvider>
  );
}

// ============================================================================
// Inner DataGrid Component
// ============================================================================

function DataGridInner<T = any>(props: GridOptions<T>) {
  const { state, dispatch, options, api, columnApi, gridRef } = useGrid<T>();
  const containerRef = useRef<HTMLDivElement>(null);

  // Refs to hold latest values for use in effects without triggering re-renders
  const optionsRef = useRef(options);
  const apiRef = useRef(api);
  const columnApiRef = useRef(columnApi);

  // Keep refs up to date
  optionsRef.current = options;
  apiRef.current = api;
  columnApiRef.current = columnApi;

  // ============================================================================
  // Initialize Data
  // ============================================================================

  useEffect(() => {
    if (props.rowData) {
      dispatch({ type: 'SET_ROW_DATA', payload: props.rowData });
    }
  }, [props.rowData, dispatch]);

  useEffect(() => {
    if (props.columnDefs) {
      const flatColumns = flattenColumnDefs(props.columnDefs);
      dispatch({ type: 'SET_COLUMN_DEFS', payload: flatColumns });
      dispatch({ type: 'SET_DISPLAYED_COLUMNS', payload: flatColumns.filter(c => !c.hide) });

      // Initialize column state
      const initialState = flatColumns.map(col => ({
        colId: col.field,
        width: col.width,
        hide: col.hide,
        pinned: col.pinned,
        sort: null,
        sortIndex: null,
        aggFunc: col.aggFunc?.toString() || null,
        rowGroup: col.enableRowGroup || false,
        rowGroupIndex: null,
        pivot: col.enablePivot || false,
        pivotIndex: null,
        flex: col.flex || null,
      }));
      dispatch({ type: 'SET_COLUMN_STATE', payload: initialState });
    }
  }, [props.columnDefs, dispatch]);

  // ============================================================================
  // Process Row Data
  // ============================================================================

  useEffect(() => {
    if (state.rowData.length === 0) {
      dispatch({ type: 'SET_ALL_ROW_NODES', payload: [] });
      dispatch({ type: 'SET_DISPLAYED_ROWS', payload: [] });
      return;
    }

    const currentOptions = optionsRef.current;
    const currentApi = apiRef.current;
    const currentColumnApi = columnApiRef.current;

    let nodes: RowNode<T>[];

    // Create row nodes
    if (currentOptions.treeData && currentOptions.getDataPath) {
      nodes = createTreeNodes(state.rowData, currentOptions.getDataPath, state.expandedGroups);
    } else {
      nodes = createRowNodes(state.rowData, currentOptions.getRowId, currentOptions.rowHeight);
    }

    dispatch({ type: 'SET_ALL_ROW_NODES', payload: nodes });

    // Apply grouping
    if (state.rowGroupColumns.length > 0 && !currentOptions.treeData) {
      const aggFunctions = new Map<string, AggregationType>();
      state.columnDefs.forEach(col => {
        if (col.aggFunc) {
          aggFunctions.set(col.field, col.aggFunc as AggregationType);
        }
      });

      nodes = groupRows(nodes, state.rowGroupColumns, state.expandedGroups, aggFunctions);
    }

    // Apply pivot
    if (state.pivotMode && state.pivotColumns.length > 0) {
      const aggFunctions = new Map<string, AggregationType>();
      state.valueColumns.forEach(field => {
        const col = state.columnDefs.find(c => c.field === field);
        if (col?.aggFunc) {
          aggFunctions.set(field, col.aggFunc as AggregationType);
        }
      });

      const pivotResult = createPivotData(
        nodes,
        state.rowGroupColumns,
        state.pivotColumns,
        state.valueColumns,
        aggFunctions
      );
      nodes = pivotResult.rows;
    }

    // Apply filtering
    nodes = filterRows(
      nodes,
      state.filterModel,
      state.quickFilterText,
      state.columnDefs,
      currentApi,
      currentColumnApi
    );

    // Apply sorting
    nodes = sortRows(nodes, state.sortModel, state.columnDefs, currentApi, currentColumnApi);

    // Apply pagination
    if (currentOptions.pagination) {
      dispatch({ type: 'SET_DISPLAYED_ROWS', payload: nodes });
      nodes = paginateRows(nodes, state.currentPage, state.pageSize);
    }

    dispatch({ type: 'SET_DISPLAYED_ROWS', payload: nodes });
  }, [
    state.rowData,
    state.rowGroupColumns,
    state.expandedGroups,
    state.pivotMode,
    state.pivotColumns,
    state.valueColumns,
    state.filterModel,
    state.quickFilterText,
    state.sortModel,
    state.currentPage,
    state.pageSize,
    state.columnDefs,
    dispatch,
  ]);

  // ============================================================================
  // Column Width Management
  // ============================================================================

  const columnWidths = useMemo(() => {
    const containerWidth = containerRef.current?.clientWidth || 1200;
    return calculateColumnWidths(state.displayedColumns, containerWidth);
  }, [state.displayedColumns, state.columnState]);

  const handleColumnResize = useCallback((field: string, width: number) => {
    const newState = state.columnState.map(cs =>
      cs.colId === field ? { ...cs, width } : cs
    );
    dispatch({ type: 'SET_COLUMN_STATE', payload: newState });

    options.onColumnResized?.({
      type: 'columnResized',
      column: state.columnDefs.find(c => c.field === field)!,
      columns: [state.columnDefs.find(c => c.field === field)!],
      finished: true,
      source: 'uiDrag',
      api,
      columnApi,
      context: options.context,
    });
  }, [state.columnState, state.columnDefs, dispatch, options, api, columnApi]);

  const handleColumnMove = useCallback((fromIndex: number, toIndex: number) => {
    const newColumns = [...state.displayedColumns];
    const [moved] = newColumns.splice(fromIndex, 1);
    newColumns.splice(toIndex, 0, moved);
    dispatch({ type: 'SET_DISPLAYED_COLUMNS', payload: newColumns });
  }, [state.displayedColumns, dispatch]);

  // ============================================================================
  // Keyboard Handling
  // ============================================================================

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Handle clipboard shortcuts
      const clipboardCtx = {
        api,
        columnApi,
        displayedRows: state.displayedRows,
        displayedColumns: state.displayedColumns,
        selectedNodes: state.selectedNodes,
        cellRanges: state.cellRanges,
        focusedCell: state.focusedCell,
        context: options.context,
        onPasteValue: (nodeId: string, field: string, value: any) => {
          dispatch({ type: 'UPDATE_CELL_VALUE', payload: { nodeId, field, value } });
        },
      };

      if (handleClipboardKeyboard(e, options, clipboardCtx)) {
        return;
      }

      // Handle other keyboard shortcuts
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'a') {
          e.preventDefault();
          api.selectAll();
        }
      }

      // Arrow key navigation
      if (state.focusedCell && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const { rowIndex, column } = state.focusedCell;
        const colIndex = state.displayedColumns.findIndex(c => c.field === column.field);

        let newRowIndex = rowIndex;
        let newColIndex = colIndex;

        switch (e.key) {
          case 'ArrowUp':
            newRowIndex = Math.max(0, rowIndex - 1);
            break;
          case 'ArrowDown':
            newRowIndex = Math.min(state.displayedRows.length - 1, rowIndex + 1);
            break;
          case 'ArrowLeft':
            newColIndex = Math.max(0, colIndex - 1);
            break;
          case 'ArrowRight':
            newColIndex = Math.min(state.displayedColumns.length - 1, colIndex + 1);
            break;
        }

        dispatch({
          type: 'SET_FOCUSED_CELL',
          payload: {
            rowIndex: newRowIndex,
            column: state.displayedColumns[newColIndex],
            rowPinned: null,
          },
        });

        // Range selection with shift
        if (e.shiftKey && options.enableRangeSelection) {
          // Extend range
        }
      }

      // Enter to start editing
      if (e.key === 'Enter' && state.focusedCell && !state.editingCell) {
        const col = state.focusedCell.column;
        if (col.editable !== false) {
          dispatch({ type: 'SET_EDITING_CELL', payload: state.focusedCell });
        }
      }

      // Escape to stop editing
      if (e.key === 'Escape' && state.editingCell) {
        dispatch({ type: 'SET_EDITING_CELL', payload: null });
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [state, options, api, columnApi, dispatch]);

  // ============================================================================
  // Grid Ready Event
  // ============================================================================

  const gridReadyFiredRef = useRef(false);

  useEffect(() => {
    if (!gridReadyFiredRef.current) {
      gridReadyFiredRef.current = true;
      options.onGridReady?.({
        type: 'gridReady',
        api,
        columnApi,
        context: options.context,
      });
    }
  }, [api, columnApi, options]);

  // ============================================================================
  // Quick Filter
  // ============================================================================

  useEffect(() => {
    if (options.quickFilterText !== undefined) {
      dispatch({ type: 'SET_QUICK_FILTER', payload: options.quickFilterText });
    }
  }, [options.quickFilterText, dispatch]);

  // ============================================================================
  // Pagination Settings
  // ============================================================================

  useEffect(() => {
    if (options.paginationPageSize) {
      dispatch({ type: 'SET_PAGE_SIZE', payload: options.paginationPageSize });
    }
  }, [options.paginationPageSize, dispatch]);

  // ============================================================================
  // Render
  // ============================================================================

  const totalWidth = useMemo(() => {
    let width = 0;
    columnWidths.forEach(w => { width += w; });
    return width;
  }, [columnWidths]);

  return (
    <div
      ref={containerRef}
      className={clsx('og-grid-container', {
        'og-grid-loading': state.loading,
        'og-grid-sidebar-visible': state.sidebarVisible,
      })}
      style={{ height: '100%', width: '100%' }}
    >
      {/* Sidebar */}
      {options.sideBar && state.sidebarVisible && (
        <div className="og-sidebar">
          <div className="og-sidebar-tabs">
            <button
              className={clsx('og-sidebar-tab', { active: state.sidebarPanel === 'columns' })}
              onClick={() => dispatch({ type: 'SET_SIDEBAR_PANEL', payload: 'columns' })}
            >
              Columns
            </button>
            <button
              className={clsx('og-sidebar-tab', { active: state.sidebarPanel === 'filters' })}
              onClick={() => dispatch({ type: 'SET_SIDEBAR_PANEL', payload: 'filters' })}
            >
              Filters
            </button>
          </div>
          <div className="og-sidebar-content">
            {state.sidebarPanel === 'columns' && <ColumnToolPanel />}
            {state.sidebarPanel === 'filters' && <FilterToolPanel />}
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="og-grid-main" ref={gridRef as any}>
        {/* Sidebar Toggle */}
        {options.sideBar && (
          <button
            className="og-sidebar-toggle"
            onClick={() => {
              dispatch({ type: 'SET_SIDEBAR_VISIBLE', payload: !state.sidebarVisible });
              if (!state.sidebarPanel) {
                dispatch({ type: 'SET_SIDEBAR_PANEL', payload: 'columns' });
              }
            }}
          >
            {state.sidebarVisible ? '◀' : '▶'}
          </button>
        )}

        {/* Header */}
        <div className="og-header-wrapper">
          <Header
            columnWidths={columnWidths}
            onColumnResize={handleColumnResize}
            onColumnMove={handleColumnMove}
          />
        </div>

        {/* Body */}
        <div className="og-body-wrapper">
          {state.loading && (
            <div className="og-loading-overlay">
              {options.loadingOverlayComponent ? (
                <options.loadingOverlayComponent />
              ) : (
                <div className="og-loading-spinner">Loading...</div>
              )}
            </div>
          )}

          {!state.loading && state.displayedRows.length === 0 && (
            <div className="og-no-rows-overlay">
              {options.noRowsOverlayComponent ? (
                <options.noRowsOverlayComponent />
              ) : (
                <div className="og-no-rows-message">No rows to display</div>
              )}
            </div>
          )}

          <VirtualScroller rowHeight={options.rowHeight}>
            {({ visibleRows, startIndex }) => (
              <div className="og-row-container" style={{ minWidth: totalWidth }}>
                {visibleRows.map((node, index) => (
                  <Row
                    key={node.id}
                    node={node}
                    rowIndex={startIndex + index}
                    columnWidths={columnWidths}
                    style={{ height: options.rowHeight || 40 }}
                  />
                ))}
              </div>
            )}
          </VirtualScroller>
        </div>

        {/* Pagination */}
        {options.pagination && !options.suppressPaginationPanel && (
          <PaginationStatusPanel />
        )}

        {/* Status Bar */}
        {options.statusPanels && <StatusBar />}
      </div>

      {/* Context Menu */}
      <ContextMenu />

      {/* Chart Manager */}
      {options.enableCharts && <ChartManager />}
    </div>
  );
}

export default DataGrid;
