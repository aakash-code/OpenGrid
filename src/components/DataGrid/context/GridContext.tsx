import React, { createContext, useContext, useReducer, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type {
  GridOptions,
  GridApi,
  ColumnApi,
  RowNode,
  ColumnDef,
  CellRange,
  FilterModel,
  SortModel,
  ColumnState,
  CellPosition,
} from '../types';

// ============================================================================
// State Types
// ============================================================================

interface GridState<T = any> {
  // Data
  rowData: T[];
  displayedRows: RowNode<T>[];
  allRowNodes: RowNode<T>[];

  // Columns
  columnDefs: ColumnDef<T>[];
  displayedColumns: ColumnDef<T>[];
  columnState: ColumnState[];

  // Selection
  selectedNodes: Set<string>;
  cellRanges: CellRange[];
  focusedCell: CellPosition | null;

  // Filtering
  filterModel: FilterModel;
  quickFilterText: string;

  // Sorting
  sortModel: SortModel[];

  // Grouping
  rowGroupColumns: string[];
  expandedGroups: Set<string>;

  // Pivot
  pivotMode: boolean;
  pivotColumns: string[];
  valueColumns: string[];

  // Pagination
  currentPage: number;
  pageSize: number;

  // Editing
  editingCell: CellPosition | null;

  // UI State
  loading: boolean;
  sidebarVisible: boolean;
  sidebarPanel: string | null;

  // Undo/Redo
  undoStack: GridAction[];
  redoStack: GridAction[];

  // Charts
  charts: Map<string, any>;

  // Context Menu
  contextMenu: {
    visible: boolean;
    x: number;
    y: number;
    items: any[];
    rowNode: RowNode<T> | null;
    column: ColumnDef<T> | null;
  };
}

// ============================================================================
// Action Types
// ============================================================================

type GridAction<T = any> =
  | { type: 'SET_ROW_DATA'; payload: T[] }
  | { type: 'SET_DISPLAYED_ROWS'; payload: RowNode<T>[] }
  | { type: 'SET_ALL_ROW_NODES'; payload: RowNode<T>[] }
  | { type: 'SET_COLUMN_DEFS'; payload: ColumnDef<T>[] }
  | { type: 'SET_DISPLAYED_COLUMNS'; payload: ColumnDef<T>[] }
  | { type: 'SET_COLUMN_STATE'; payload: ColumnState[] }
  | { type: 'SELECT_NODE'; payload: { nodeId: string; selected: boolean; clearOthers?: boolean } }
  | { type: 'SELECT_ALL'; payload: boolean }
  | { type: 'SET_CELL_RANGES'; payload: CellRange[] }
  | { type: 'ADD_CELL_RANGE'; payload: CellRange }
  | { type: 'CLEAR_CELL_RANGES' }
  | { type: 'SET_FOCUSED_CELL'; payload: CellPosition | null }
  | { type: 'SET_FILTER_MODEL'; payload: FilterModel }
  | { type: 'SET_QUICK_FILTER'; payload: string }
  | { type: 'SET_SORT_MODEL'; payload: SortModel[] }
  | { type: 'SET_ROW_GROUP_COLUMNS'; payload: string[] }
  | { type: 'TOGGLE_GROUP_EXPANDED'; payload: string }
  | { type: 'EXPAND_ALL' }
  | { type: 'COLLAPSE_ALL' }
  | { type: 'SET_PIVOT_MODE'; payload: boolean }
  | { type: 'SET_PIVOT_COLUMNS'; payload: string[] }
  | { type: 'SET_VALUE_COLUMNS'; payload: string[] }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_PAGE_SIZE'; payload: number }
  | { type: 'SET_EDITING_CELL'; payload: CellPosition | null }
  | { type: 'UPDATE_CELL_VALUE'; payload: { nodeId: string; field: string; value: any } }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_SIDEBAR_VISIBLE'; payload: boolean }
  | { type: 'SET_SIDEBAR_PANEL'; payload: string | null }
  | { type: 'PUSH_UNDO'; payload: GridAction }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'ADD_CHART'; payload: { id: string; chart: any } }
  | { type: 'REMOVE_CHART'; payload: string }
  | { type: 'SET_CONTEXT_MENU'; payload: GridState<T>['contextMenu'] }
  | { type: 'RESET_STATE' };

// ============================================================================
// Initial State
// ============================================================================

const createInitialState = <T,>(): GridState<T> => ({
  rowData: [],
  displayedRows: [],
  allRowNodes: [],
  columnDefs: [],
  displayedColumns: [],
  columnState: [],
  selectedNodes: new Set(),
  cellRanges: [],
  focusedCell: null,
  filterModel: {},
  quickFilterText: '',
  sortModel: [],
  rowGroupColumns: [],
  expandedGroups: new Set(),
  pivotMode: false,
  pivotColumns: [],
  valueColumns: [],
  currentPage: 0,
  pageSize: 100,
  editingCell: null,
  loading: false,
  sidebarVisible: false,
  sidebarPanel: null,
  undoStack: [],
  redoStack: [],
  charts: new Map(),
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    items: [],
    rowNode: null,
    column: null,
  },
});

// ============================================================================
// Reducer
// ============================================================================

function gridReducer<T>(state: GridState<T>, action: GridAction<T>): GridState<T> {
  switch (action.type) {
    case 'SET_ROW_DATA':
      return { ...state, rowData: action.payload };

    case 'SET_DISPLAYED_ROWS':
      return { ...state, displayedRows: action.payload };

    case 'SET_ALL_ROW_NODES':
      return { ...state, allRowNodes: action.payload };

    case 'SET_COLUMN_DEFS':
      return { ...state, columnDefs: action.payload };

    case 'SET_DISPLAYED_COLUMNS':
      return { ...state, displayedColumns: action.payload };

    case 'SET_COLUMN_STATE':
      return { ...state, columnState: action.payload };

    case 'SELECT_NODE': {
      const newSelected = new Set(action.payload.clearOthers ? [] : state.selectedNodes);
      if (action.payload.selected) {
        newSelected.add(action.payload.nodeId);
      } else {
        newSelected.delete(action.payload.nodeId);
      }
      return { ...state, selectedNodes: newSelected };
    }

    case 'SELECT_ALL': {
      if (action.payload) {
        const allIds = new Set(state.displayedRows.map(r => r.id));
        return { ...state, selectedNodes: allIds };
      }
      return { ...state, selectedNodes: new Set() };
    }

    case 'SET_CELL_RANGES':
      return { ...state, cellRanges: action.payload };

    case 'ADD_CELL_RANGE':
      return { ...state, cellRanges: [...state.cellRanges, action.payload] };

    case 'CLEAR_CELL_RANGES':
      return { ...state, cellRanges: [] };

    case 'SET_FOCUSED_CELL':
      return { ...state, focusedCell: action.payload };

    case 'SET_FILTER_MODEL':
      return { ...state, filterModel: action.payload };

    case 'SET_QUICK_FILTER':
      return { ...state, quickFilterText: action.payload };

    case 'SET_SORT_MODEL':
      return { ...state, sortModel: action.payload };

    case 'SET_ROW_GROUP_COLUMNS':
      return { ...state, rowGroupColumns: action.payload };

    case 'TOGGLE_GROUP_EXPANDED': {
      const newExpanded = new Set(state.expandedGroups);
      if (newExpanded.has(action.payload)) {
        newExpanded.delete(action.payload);
      } else {
        newExpanded.add(action.payload);
      }
      return { ...state, expandedGroups: newExpanded };
    }

    case 'EXPAND_ALL': {
      const allGroupIds = new Set<string>();
      state.allRowNodes.forEach(node => {
        if (node.group) {
          allGroupIds.add(node.id);
        }
      });
      return { ...state, expandedGroups: allGroupIds };
    }

    case 'COLLAPSE_ALL':
      return { ...state, expandedGroups: new Set() };

    case 'SET_PIVOT_MODE':
      return { ...state, pivotMode: action.payload };

    case 'SET_PIVOT_COLUMNS':
      return { ...state, pivotColumns: action.payload };

    case 'SET_VALUE_COLUMNS':
      return { ...state, valueColumns: action.payload };

    case 'SET_PAGE':
      return { ...state, currentPage: action.payload };

    case 'SET_PAGE_SIZE':
      return { ...state, pageSize: action.payload, currentPage: 0 };

    case 'SET_EDITING_CELL':
      return { ...state, editingCell: action.payload };

    case 'UPDATE_CELL_VALUE': {
      const { nodeId, field, value } = action.payload;
      const newRowData = state.rowData.map((row, idx) => {
        const node = state.allRowNodes[idx];
        if (node && node.id === nodeId) {
          return { ...row, [field]: value };
        }
        return row;
      });
      return { ...state, rowData: newRowData };
    }

    case 'SET_LOADING':
      return { ...state, loading: action.payload };

    case 'SET_SIDEBAR_VISIBLE':
      return { ...state, sidebarVisible: action.payload };

    case 'SET_SIDEBAR_PANEL':
      return { ...state, sidebarPanel: action.payload };

    case 'PUSH_UNDO':
      return {
        ...state,
        undoStack: [...state.undoStack.slice(-99), action.payload],
        redoStack: [],
      };

    case 'UNDO': {
      if (state.undoStack.length === 0) return state;
      const lastAction = state.undoStack[state.undoStack.length - 1];
      return {
        ...state,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, lastAction],
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;
      const lastAction = state.redoStack[state.redoStack.length - 1];
      return {
        ...state,
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, lastAction],
      };
    }

    case 'ADD_CHART': {
      const newCharts = new Map(state.charts);
      newCharts.set(action.payload.id, action.payload.chart);
      return { ...state, charts: newCharts };
    }

    case 'REMOVE_CHART': {
      const newCharts = new Map(state.charts);
      newCharts.delete(action.payload);
      return { ...state, charts: newCharts };
    }

    case 'SET_CONTEXT_MENU':
      return { ...state, contextMenu: action.payload };

    case 'RESET_STATE':
      return createInitialState<T>();

    default:
      return state;
  }
}

// ============================================================================
// Context Types
// ============================================================================

interface GridContextValue<T = any> {
  state: GridState<T>;
  dispatch: React.Dispatch<GridAction<T>>;
  options: GridOptions<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  gridRef: React.RefObject<HTMLDivElement | null>;
}

const GridContext = createContext<GridContextValue<any> | null>(null);

// ============================================================================
// Provider Component
// ============================================================================

interface GridProviderProps<T = any> {
  children: React.ReactNode;
  options: GridOptions<T>;
}

export function GridProvider<T = any>({ children, options }: GridProviderProps<T>) {
  const [state, dispatch] = useReducer(gridReducer<T>, createInitialState<T>());
  const gridRef = useRef<HTMLDivElement>(null);
  const eventListeners = useRef<Map<string, Set<(event: any) => void>>>(new Map());

  // ============================================================================
  // Grid API Implementation
  // ============================================================================

  const api = useMemo<GridApi<T>>(() => {
    const emitEvent = (type: string, event: any) => {
      const listeners = eventListeners.current.get(type);
      if (listeners) {
        listeners.forEach(listener => listener(event));
      }
    };

    return {
      // Data
      setRowData: (rowData: T[]) => {
        dispatch({ type: 'SET_ROW_DATA', payload: rowData });
      },

      getRowNode: (id: string) => {
        return state.allRowNodes.find(node => node.id === id);
      },

      forEachNode: (callback) => {
        state.allRowNodes.forEach((node, index) => callback(node, index));
      },

      forEachNodeAfterFilter: (callback) => {
        state.displayedRows.forEach((node, index) => callback(node, index));
      },

      forEachNodeAfterFilterAndSort: (callback) => {
        state.displayedRows.forEach((node, index) => callback(node, index));
      },

      forEachLeafNode: (callback) => {
        state.allRowNodes
          .filter(node => !node.group)
          .forEach((node, index) => callback(node, index));
      },

      getDisplayedRowAtIndex: (index: number) => {
        return state.displayedRows[index];
      },

      getDisplayedRowCount: () => state.displayedRows.length,

      getModel: () => ({
        getRow: (index: number) => state.displayedRows[index],
        getRowCount: () => state.displayedRows.length,
        getTopLevelRowCount: () => state.allRowNodes.filter(n => !n.parent).length,
        getTopLevelRowDisplayedIndex: (topLevelIndex: number) => topLevelIndex,
        getRowIndexAtPixel: (pixel: number) => Math.floor(pixel / (options.rowHeight || 40)),
        isRowPresent: (rowNode: RowNode<T>) => state.allRowNodes.some(n => n.id === rowNode.id),
        getRowBounds: (index: number) => {
          const rowHeight = options.rowHeight || 40;
          return { rowTop: index * rowHeight, rowHeight };
        },
        isEmpty: () => state.displayedRows.length === 0,
        isRowsToRender: () => state.displayedRows.length > 0,
        forEachNode: (callback) => state.allRowNodes.forEach((node, index) => callback(node, index)),
        getNodesInRangeForSelection: (first, last) => {
          const startIdx = state.displayedRows.findIndex(n => n.id === first.id);
          const endIdx = state.displayedRows.findIndex(n => n.id === last.id);
          const minIdx = Math.min(startIdx, endIdx);
          const maxIdx = Math.max(startIdx, endIdx);
          return state.displayedRows.slice(minIdx, maxIdx + 1);
        },
      }),

      // Selection
      selectAll: () => dispatch({ type: 'SELECT_ALL', payload: true }),
      deselectAll: () => dispatch({ type: 'SELECT_ALL', payload: false }),
      selectAllFiltered: () => dispatch({ type: 'SELECT_ALL', payload: true }),
      deselectAllFiltered: () => dispatch({ type: 'SELECT_ALL', payload: false }),
      selectAllOnCurrentPage: () => dispatch({ type: 'SELECT_ALL', payload: true }),
      deselectAllOnCurrentPage: () => dispatch({ type: 'SELECT_ALL', payload: false }),

      selectNode: (node, clearOthers = false) => {
        dispatch({
          type: 'SELECT_NODE',
          payload: { nodeId: node.id, selected: true, clearOthers }
        });
      },
      deselectNode: (node) => {
        dispatch({
          type: 'SELECT_NODE',
          payload: { nodeId: node.id, selected: false }
        });
      },

      getSelectedNodes: () => {
        return state.allRowNodes.filter(node => state.selectedNodes.has(node.id));
      },

      getSelectedRows: () => {
        return state.allRowNodes
          .filter(node => state.selectedNodes.has(node.id))
          .map(node => node.data);
      },

      setNodesSelected: ({ nodes, newValue }) => {
        nodes.forEach(node => {
          dispatch({
            type: 'SELECT_NODE',
            payload: { nodeId: node.id, selected: newValue },
          });
        });
      },

      // Range Selection
      getCellRanges: () => state.cellRanges,

      addCellRange: (params) => {
        const range: CellRange = {
          id: uuidv4(),
          startRow: { rowIndex: params.rowStartIndex || 0, rowPinned: params.rowStartPinned },
          endRow: { rowIndex: params.rowEndIndex || 0, rowPinned: params.rowEndPinned },
          columns: params.columns?.map(c => typeof c === 'string' ? state.columnDefs.find(col => col.field === c)! : c) || [],
          startColumn: typeof params.columnStart === 'string'
            ? state.columnDefs.find(col => col.field === params.columnStart)!
            : params.columnStart!,
        };
        dispatch({ type: 'ADD_CELL_RANGE', payload: range });
      },

      clearRangeSelection: () => dispatch({ type: 'CLEAR_CELL_RANGES' }),

      // Filtering
      setFilterModel: (model) => {
        dispatch({ type: 'SET_FILTER_MODEL', payload: model || {} });
        emitEvent('filterChanged', { type: 'filterChanged', source: 'api' });
      },

      getFilterModel: () => state.filterModel,

      setQuickFilter: (text) => {
        dispatch({ type: 'SET_QUICK_FILTER', payload: text });
      },

      isQuickFilterPresent: () => state.quickFilterText.length > 0,
      isColumnFilterPresent: () => Object.keys(state.filterModel).length > 0,
      isAnyFilterPresent: () => state.quickFilterText.length > 0 || Object.keys(state.filterModel).length > 0,

      getFilterInstance: (_colKey) => {
        // Return filter instance - would be implemented with refs
        return undefined;
      },

      destroyFilter: (colKey) => {
        const newModel = { ...state.filterModel };
        delete newModel[colKey];
        dispatch({ type: 'SET_FILTER_MODEL', payload: newModel });
      },

      onFilterChanged: () => {
        emitEvent('filterChanged', { type: 'filterChanged', source: 'api' });
      },

      // Sorting
      setSortModel: (model) => {
        dispatch({ type: 'SET_SORT_MODEL', payload: model });
        emitEvent('sortChanged', { type: 'sortChanged', source: 'api' });
      },

      getSortModel: () => state.sortModel,

      onSortChanged: () => {
        emitEvent('sortChanged', { type: 'sortChanged', source: 'api' });
      },

      // Grouping
      expandAll: () => dispatch({ type: 'EXPAND_ALL' }),
      collapseAll: () => dispatch({ type: 'COLLAPSE_ALL' }),

      setRowNodeExpanded: (rowNode, _expanded) => {
        dispatch({ type: 'TOGGLE_GROUP_EXPANDED', payload: rowNode.id });
      },

      onGroupExpandedOrCollapsed: () => {
        emitEvent('rowGroupOpened', { type: 'rowGroupOpened' });
      },

      // Refresh
      refreshCells: () => {
        // Force re-render - implemented via state
      },

      redrawRows: () => {
        // Force re-render - implemented via state
      },

      refreshHeader: () => {
        // Force header re-render
      },

      // Editing
      startEditingCell: (params) => {
        const column = state.columnDefs.find(col => col.field === params.colKey);
        if (column) {
          dispatch({
            type: 'SET_EDITING_CELL',
            payload: {
              rowIndex: params.rowIndex,
              column,
              rowPinned: params.rowPinned,
            },
          });
        }
      },

      stopEditing: (_cancel) => {
        dispatch({ type: 'SET_EDITING_CELL', payload: null });
      },

      getEditingCells: () => {
        return state.editingCell ? [state.editingCell] : [];
      },

      // Clipboard
      copyToClipboard: () => {
        // Implemented in clipboard feature
      },

      copySelectedRowsToClipboard: () => {
        // Implemented in clipboard feature
      },

      copySelectedRangeToClipboard: () => {
        // Implemented in clipboard feature
      },

      pasteFromClipboard: () => {
        // Implemented in clipboard feature
      },

      // Export
      exportDataAsCsv: (_params) => {
        // Implemented in export feature
      },

      exportDataAsExcel: (_params) => {
        // Implemented in export feature
      },

      getDataAsCsv: (_params) => {
        // Implemented in export feature
        return '';
      },

      getDataAsExcel: (_params) => {
        // Implemented in export feature
        return new Blob();
      },

      // Chart
      createRangeChart: (_params) => {
        // Implemented in chart feature
        return undefined;
      },

      createPivotChart: (_params) => {
        // Implemented in chart feature
        return undefined;
      },

      getChartRef: (chartId) => {
        return state.charts.get(chartId);
      },

      getChartModels: () => {
        return Array.from(state.charts.values());
      },

      destroyChart: (chartId) => {
        dispatch({ type: 'REMOVE_CHART', payload: chartId });
      },

      // Pagination
      paginationGoToPage: (page) => {
        dispatch({ type: 'SET_PAGE', payload: page });
      },

      paginationGoToNextPage: () => {
        const totalPages = Math.ceil(state.displayedRows.length / state.pageSize);
        if (state.currentPage < totalPages - 1) {
          dispatch({ type: 'SET_PAGE', payload: state.currentPage + 1 });
        }
      },

      paginationGoToPreviousPage: () => {
        if (state.currentPage > 0) {
          dispatch({ type: 'SET_PAGE', payload: state.currentPage - 1 });
        }
      },

      paginationGoToFirstPage: () => {
        dispatch({ type: 'SET_PAGE', payload: 0 });
      },

      paginationGoToLastPage: () => {
        const totalPages = Math.ceil(state.displayedRows.length / state.pageSize);
        dispatch({ type: 'SET_PAGE', payload: totalPages - 1 });
      },

      paginationGetPageSize: () => state.pageSize,

      paginationSetPageSize: (size) => {
        dispatch({ type: 'SET_PAGE_SIZE', payload: size });
      },

      paginationGetCurrentPage: () => state.currentPage,

      paginationGetTotalPages: () => Math.ceil(state.displayedRows.length / state.pageSize),

      paginationGetRowCount: () => state.displayedRows.length,

      // Scrolling
      ensureIndexVisible: (_index) => {
        // Implemented via ref to grid container
      },

      ensureNodeVisible: (_nodeOrData) => {
        // Implemented via ref to grid container
      },

      ensureColumnVisible: (_colId) => {
        // Implemented via ref to grid container
      },

      getVerticalPixelRange: () => ({ top: 0, bottom: 0 }),
      getHorizontalPixelRange: () => ({ left: 0, right: 0 }),

      // Row Pinning
      setPinnedTopRowData: () => {},
      setPinnedBottomRowData: () => {},
      getPinnedTopRowCount: () => 0,
      getPinnedBottomRowCount: () => 0,
      getPinnedTopRow: () => undefined,
      getPinnedBottomRow: () => undefined,

      // Context
      getContext: () => options.context,

      // Overlays
      showLoadingOverlay: () => dispatch({ type: 'SET_LOADING', payload: true }),
      showNoRowsOverlay: () => {},
      hideOverlay: () => dispatch({ type: 'SET_LOADING', payload: false }),

      // Flash Cells
      flashCells: () => {},

      // Master Detail
      getDetailGridInfo: () => undefined,
      forEachDetailGridInfo: () => {},

      // Destroy
      destroy: () => dispatch({ type: 'RESET_STATE' }),
      isDestroyed: () => false,

      // Events
      addEventListener: (eventType, listener) => {
        if (!eventListeners.current.has(eventType)) {
          eventListeners.current.set(eventType, new Set());
        }
        eventListeners.current.get(eventType)!.add(listener);
      },

      removeEventListener: (eventType, listener) => {
        eventListeners.current.get(eventType)?.delete(listener);
      },

      // Misc
      sizeColumnsToFit: () => {},
      resetRowHeights: () => {},
      onRowHeightChanged: () => {},
      getValue: (colKey, rowNode) => {
        const col = state.columnDefs.find(c => c.field === colKey);
        const data = rowNode.data as Record<string, unknown>;
        if (col?.valueGetter) {
          return col.valueGetter({
            data: rowNode.data,
            node: rowNode,
            column: col,
            colDef: col,
            api: api,
            columnApi: columnApi,
            context: options.context,
            getValue: (field) => data[field],
          });
        }
        return data[colKey];
      },
      setHeaderHeight: () => {},
      setGroupHeaderHeight: () => {},
      setFloatingFiltersHeight: () => {},
      setPivotHeaderHeight: () => {},
      setPivotGroupHeaderHeight: () => {},
    };
  }, [state, options, dispatch]);

  // ============================================================================
  // Column API Implementation
  // ============================================================================

  const columnApi = useMemo<ColumnApi>(() => ({
    getColumn: (colId) => state.columnDefs.find(col => col.field === colId),
    getColumns: () => state.columnDefs,
    getAllColumns: () => state.columnDefs,
    getAllDisplayedColumns: () => state.displayedColumns,
    getAllDisplayedVirtualColumns: () => state.displayedColumns,
    getDisplayedCenterColumns: () => state.displayedColumns.filter(c => !c.pinned),
    getDisplayedLeftColumns: () => state.displayedColumns.filter(c => c.pinned === 'left'),
    getDisplayedRightColumns: () => state.displayedColumns.filter(c => c.pinned === 'right'),
    getAllDisplayedColumnGroups: () => [],

    setColumnVisible: (colId, visible) => {
      const newState = state.columnState.map(cs =>
        cs.colId === colId ? { ...cs, hide: !visible } : cs
      );
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
    },

    setColumnsVisible: (colIds, visible) => {
      const colIdSet = new Set(colIds);
      const newState = state.columnState.map(cs =>
        colIdSet.has(cs.colId) ? { ...cs, hide: !visible } : cs
      );
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
    },

    setColumnPinned: (colId, pinned) => {
      const newState = state.columnState.map(cs =>
        cs.colId === colId ? { ...cs, pinned } : cs
      );
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
    },

    setColumnsPinned: (colIds, pinned) => {
      const colIdSet = new Set(colIds);
      const newState = state.columnState.map(cs =>
        colIdSet.has(cs.colId) ? { ...cs, pinned } : cs
      );
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
    },

    getColumnState: () => state.columnState,
    setColumnState: (newState) => {
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
      return true;
    },
    resetColumnState: () => {
      const initialState = state.columnDefs.map(col => ({
        colId: col.field,
        width: col.width,
        hide: col.hide,
        pinned: col.pinned,
        sort: null,
        sortIndex: null,
        aggFunc: null,
        rowGroup: col.enableRowGroup || false,
        rowGroupIndex: null,
        pivot: col.enablePivot || false,
        pivotIndex: null,
        flex: col.flex || null,
      }));
      dispatch({ type: 'SET_COLUMN_STATE', payload: initialState });
    },
    applyColumnState: (params) => {
      dispatch({ type: 'SET_COLUMN_STATE', payload: params.state });
      return true;
    },

    getColumnGroupState: () => [],
    setColumnGroupState: () => {},
    resetColumnGroupState: () => {},

    isPinning: () => state.displayedColumns.some(c => c.pinned),
    isPinningLeft: () => state.displayedColumns.some(c => c.pinned === 'left'),
    isPinningRight: () => state.displayedColumns.some(c => c.pinned === 'right'),

    moveColumn: () => {},
    moveColumns: () => {},
    moveColumnByIndex: () => {},

    setColumnWidth: (colId, width) => {
      const newState = state.columnState.map(cs =>
        cs.colId === colId ? { ...cs, width } : cs
      );
      dispatch({ type: 'SET_COLUMN_STATE', payload: newState });
    },
    setColumnWidths: () => {},

    getRowGroupColumns: () => {
      return state.columnDefs.filter(col => state.rowGroupColumns.includes(col.field));
    },
    setRowGroupColumns: (colIds) => {
      dispatch({ type: 'SET_ROW_GROUP_COLUMNS', payload: colIds });
    },
    addRowGroupColumn: (colId) => {
      if (!state.rowGroupColumns.includes(colId)) {
        dispatch({ type: 'SET_ROW_GROUP_COLUMNS', payload: [...state.rowGroupColumns, colId] });
      }
    },
    addRowGroupColumns: (colIds) => {
      const newCols = colIds.filter(id => !state.rowGroupColumns.includes(id));
      dispatch({ type: 'SET_ROW_GROUP_COLUMNS', payload: [...state.rowGroupColumns, ...newCols] });
    },
    removeRowGroupColumn: (colId) => {
      dispatch({ type: 'SET_ROW_GROUP_COLUMNS', payload: state.rowGroupColumns.filter(id => id !== colId) });
    },
    removeRowGroupColumns: (colIds) => {
      const removeSet = new Set(colIds);
      dispatch({ type: 'SET_ROW_GROUP_COLUMNS', payload: state.rowGroupColumns.filter(id => !removeSet.has(id)) });
    },
    moveRowGroupColumn: () => {},

    getPivotColumns: () => {
      return state.columnDefs.filter(col => state.pivotColumns.includes(col.field));
    },
    setPivotColumns: (colIds) => {
      dispatch({ type: 'SET_PIVOT_COLUMNS', payload: colIds });
    },
    addPivotColumn: (colId) => {
      if (!state.pivotColumns.includes(colId)) {
        dispatch({ type: 'SET_PIVOT_COLUMNS', payload: [...state.pivotColumns, colId] });
      }
    },
    addPivotColumns: (colIds) => {
      const newCols = colIds.filter(id => !state.pivotColumns.includes(id));
      dispatch({ type: 'SET_PIVOT_COLUMNS', payload: [...state.pivotColumns, ...newCols] });
    },
    removePivotColumn: (colId) => {
      dispatch({ type: 'SET_PIVOT_COLUMNS', payload: state.pivotColumns.filter(id => id !== colId) });
    },
    removePivotColumns: (colIds) => {
      const removeSet = new Set(colIds);
      dispatch({ type: 'SET_PIVOT_COLUMNS', payload: state.pivotColumns.filter(id => !removeSet.has(id)) });
    },

    getValueColumns: () => {
      return state.columnDefs.filter(col => state.valueColumns.includes(col.field));
    },
    setValueColumns: (colIds) => {
      dispatch({ type: 'SET_VALUE_COLUMNS', payload: colIds });
    },
    addValueColumn: (colId) => {
      if (!state.valueColumns.includes(colId)) {
        dispatch({ type: 'SET_VALUE_COLUMNS', payload: [...state.valueColumns, colId] });
      }
    },
    addValueColumns: (colIds) => {
      const newCols = colIds.filter(id => !state.valueColumns.includes(id));
      dispatch({ type: 'SET_VALUE_COLUMNS', payload: [...state.valueColumns, ...newCols] });
    },
    removeValueColumn: (colId) => {
      dispatch({ type: 'SET_VALUE_COLUMNS', payload: state.valueColumns.filter(id => id !== colId) });
    },
    removeValueColumns: (colIds) => {
      const removeSet = new Set(colIds);
      dispatch({ type: 'SET_VALUE_COLUMNS', payload: state.valueColumns.filter(id => !removeSet.has(id)) });
    },

    sizeColumnsToFit: () => {},
    autoSizeColumn: () => {},
    autoSizeColumns: () => {},
    autoSizeAllColumns: () => {},
    ensureColumnVisible: (_colId: string | number) => {
      // Implemented via ref to grid container
    },
  }), [state, dispatch]);

  const contextValue: GridContextValue<T> = {
    state,
    dispatch,
    options,
    api,
    columnApi,
    gridRef,
  };

  return (
    <GridContext.Provider value={contextValue}>
      {children}
    </GridContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

export function useGrid<T = any>(): GridContextValue<T> {
  const context = useContext(GridContext);
  if (!context) {
    throw new Error('useGrid must be used within a GridProvider');
  }
  return context as GridContextValue<T>;
}

export { GridContext };
