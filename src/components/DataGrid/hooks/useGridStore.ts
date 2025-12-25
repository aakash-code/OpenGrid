// ============================================================================
// OpenGrid Zustand Store - High Performance State Management
// ============================================================================

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  RowNode,
  ColumnDef,
  SortModel,
  FilterModel,
  CellRange,
  ColumnState,
} from '../types';

// ============================================================================
// State Interfaces
// ============================================================================

export interface GridState<T = any> {
  // Core Data
  rowData: T[];
  allRowNodes: RowNode<T>[];
  displayedRows: RowNode<T>[];

  // Column State
  columnDefs: ColumnDef<T>[];
  displayedColumns: ColumnDef<T>[];
  columnState: Map<string, ColumnState>;
  columnWidths: Map<string, number>;

  // Sorting & Filtering
  sortModel: SortModel[];
  filterModel: FilterModel;
  quickFilterText: string;

  // Selection
  selectedNodes: Set<string>;
  cellRanges: CellRange[];
  focusedCell: { rowIndex: number; colIndex: number; column: ColumnDef<T> } | null;

  // Grouping & Pivot
  rowGroupColumns: string[];
  pivotColumns: string[];
  valueColumns: string[];
  expandedGroups: Set<string>;
  pivotMode: boolean;

  // Pinned Rows
  pinnedTopRows: RowNode<T>[];
  pinnedBottomRows: RowNode<T>[];

  // Pagination
  currentPage: number;
  pageSize: number;

  // Editing
  editingCell: { rowIndex: number; column: ColumnDef<T>; rowPinned?: 'top' | 'bottom' | null } | null;

  // UI State
  sideBarOpen: boolean;
  activeSideBarPanel: 'columns' | 'filters' | null;
  contextMenu: { x: number; y: number; rowNode?: RowNode<T>; column?: ColumnDef<T> } | null;

  // Charts
  charts: Map<string, any>;

  // Undo/Redo
  undoStack: UndoableAction[];
  redoStack: UndoableAction[];

  // Loading State
  isLoading: boolean;
  loadingOverlayMessage: string;
}

export interface UndoableAction {
  id: string;
  type: 'cellEdit' | 'paste' | 'delete' | 'fill';
  changes: CellChange[];
  timestamp: number;
}

export interface CellChange {
  nodeId: string;
  field: string;
  oldValue: any;
  newValue: any;
}

// ============================================================================
// Actions Interface
// ============================================================================

export interface GridActions<T = any> {
  // Data Actions
  setRowData: (data: T[]) => void;
  setDisplayedRows: (rows: RowNode<T>[]) => void;
  updateRowNode: (nodeId: string, data: Partial<T>) => void;

  // Column Actions
  setColumnDefs: (columns: ColumnDef<T>[]) => void;
  setColumnWidth: (field: string, width: number) => void;
  setColumnVisible: (field: string, visible: boolean) => void;
  setColumnPinned: (field: string, pinned: 'left' | 'right' | null) => void;
  moveColumn: (fromIndex: number, toIndex: number) => void;

  // Sort Actions
  setSortModel: (model: SortModel[]) => void;
  addSort: (colId: string, direction: 'asc' | 'desc', multiSort?: boolean) => void;
  clearSort: () => void;

  // Filter Actions
  setFilterModel: (model: FilterModel) => void;
  setColumnFilter: (field: string, filter: any) => void;
  clearFilters: () => void;
  setQuickFilter: (text: string) => void;

  // Selection Actions
  selectNode: (nodeId: string, clearOthers?: boolean) => void;
  deselectNode: (nodeId: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  selectRange: (startId: string, endId: string) => void;
  setCellRanges: (ranges: CellRange[]) => void;
  setFocusedCell: (cell: GridState<T>['focusedCell']) => void;

  // Grouping Actions
  setRowGroupColumns: (columns: string[]) => void;
  addRowGroupColumn: (field: string) => void;
  removeRowGroupColumn: (field: string) => void;
  setPivotColumns: (columns: string[]) => void;
  setValueColumns: (columns: string[]) => void;
  toggleGroupExpanded: (groupId: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
  setPivotMode: (enabled: boolean) => void;

  // Pinned Row Actions
  setPinnedTopRows: (rows: T[]) => void;
  setPinnedBottomRows: (rows: T[]) => void;

  // Pagination Actions
  setCurrentPage: (page: number) => void;
  setPageSize: (size: number) => void;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  goToFirstPage: () => void;
  goToLastPage: () => void;

  // Editing Actions
  startEditing: (rowIndex: number, column: ColumnDef<T>) => void;
  stopEditing: (cancel?: boolean) => void;
  setCellValue: (nodeId: string, field: string, value: any, recordUndo?: boolean) => void;

  // UI Actions
  setSideBarOpen: (open: boolean) => void;
  setActiveSideBarPanel: (panel: 'columns' | 'filters' | null) => void;
  showContextMenu: (x: number, y: number, rowNode?: RowNode<T>, column?: ColumnDef<T>) => void;
  hideContextMenu: () => void;

  // Chart Actions
  addChart: (id: string, chart: any) => void;
  removeChart: (id: string) => void;

  // Undo/Redo Actions
  undo: () => CellChange[] | null;
  redo: () => CellChange[] | null;
  recordChange: (change: CellChange) => void;
  beginTransaction: (type: UndoableAction['type']) => string;
  commitTransaction: (id: string) => void;

  // Loading Actions
  setLoading: (loading: boolean, message?: string) => void;

  // Reset
  resetState: () => void;
}

// ============================================================================
// Initial State
// ============================================================================

const createInitialState = <T>(): GridState<T> => ({
  rowData: [],
  allRowNodes: [],
  displayedRows: [],
  columnDefs: [],
  displayedColumns: [],
  columnState: new Map(),
  columnWidths: new Map(),
  sortModel: [],
  filterModel: {},
  quickFilterText: '',
  selectedNodes: new Set(),
  cellRanges: [],
  focusedCell: null,
  rowGroupColumns: [],
  pivotColumns: [],
  valueColumns: [],
  expandedGroups: new Set(),
  pivotMode: false,
  pinnedTopRows: [],
  pinnedBottomRows: [],
  currentPage: 0,
  pageSize: 100,
  editingCell: null,
  sideBarOpen: false,
  activeSideBarPanel: null,
  contextMenu: null,
  charts: new Map(),
  undoStack: [],
  redoStack: [],
  isLoading: false,
  loadingOverlayMessage: '',
});

// ============================================================================
// Store Creator
// ============================================================================

let transactionInProgress: { id: string; type: UndoableAction['type']; changes: CellChange[] } | null = null;

export const createGridStore = <T = any>() => {
  return create<GridState<T> & GridActions<T>>()(
    subscribeWithSelector(
      immer((set, get) => ({
        ...createInitialState<T>(),

        // ============================================================================
        // Data Actions
        // ============================================================================

        setRowData: (data) => set((state) => {
          state.rowData = data as any;
        }),

        setDisplayedRows: (rows) => set((state) => {
          state.displayedRows = rows as any;
        }),

        updateRowNode: (nodeId, data) => set((state) => {
          const node = state.allRowNodes.find(n => n.id === nodeId);
          if (node) {
            Object.assign(node.data as any, data);
          }
        }),

        // ============================================================================
        // Column Actions
        // ============================================================================

        setColumnDefs: (columns) => set((state) => {
          state.columnDefs = columns as any;
          state.displayedColumns = columns.filter(col => !col.hide) as any;
        }),

        setColumnWidth: (field, width) => set((state) => {
          state.columnWidths.set(field, width);
        }),

        setColumnVisible: (field, visible) => set((state) => {
          const col = state.columnDefs.find(c => c.field === field);
          if (col) {
            col.hide = !visible;
            state.displayedColumns = state.columnDefs.filter(c => !c.hide);
          }
        }),

        setColumnPinned: (field, pinned) => set((state) => {
          const col = state.columnDefs.find(c => c.field === field);
          if (col) {
            col.pinned = pinned;
          }
        }),

        moveColumn: (fromIndex, toIndex) => set((state) => {
          const [removed] = state.displayedColumns.splice(fromIndex, 1);
          state.displayedColumns.splice(toIndex, 0, removed);
        }),

        // ============================================================================
        // Sort Actions
        // ============================================================================

        setSortModel: (model) => set((state) => {
          state.sortModel = model;
        }),

        addSort: (colId, direction, multiSort = false) => set((state) => {
          if (!multiSort) {
            state.sortModel = [{ colId, sort: direction }];
          } else {
            const existing = state.sortModel.findIndex(s => s.colId === colId);
            if (existing >= 0) {
              state.sortModel[existing].sort = direction;
            } else {
              state.sortModel.push({ colId, sort: direction });
            }
          }
        }),

        clearSort: () => set((state) => {
          state.sortModel = [];
        }),

        // ============================================================================
        // Filter Actions
        // ============================================================================

        setFilterModel: (model) => set((state) => {
          state.filterModel = model;
        }),

        setColumnFilter: (field, filter) => set((state) => {
          if (filter === null || filter === undefined) {
            delete state.filterModel[field];
          } else {
            state.filterModel[field] = filter;
          }
        }),

        clearFilters: () => set((state) => {
          state.filterModel = {};
        }),

        setQuickFilter: (text) => set((state) => {
          state.quickFilterText = text;
        }),

        // ============================================================================
        // Selection Actions
        // ============================================================================

        selectNode: (nodeId, clearOthers = false) => set((state) => {
          if (clearOthers) {
            state.selectedNodes.clear();
          }
          state.selectedNodes.add(nodeId);
        }),

        deselectNode: (nodeId) => set((state) => {
          state.selectedNodes.delete(nodeId);
        }),

        selectAll: () => set((state) => {
          state.displayedRows.forEach(row => {
            if (!row.group) {
              state.selectedNodes.add(row.id);
            }
          });
        }),

        deselectAll: () => set((state) => {
          state.selectedNodes.clear();
        }),

        selectRange: (startId, endId) => set((state) => {
          const startIndex = state.displayedRows.findIndex(r => r.id === startId);
          const endIndex = state.displayedRows.findIndex(r => r.id === endId);
          if (startIndex >= 0 && endIndex >= 0) {
            const [from, to] = startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
            for (let i = from; i <= to; i++) {
              if (!state.displayedRows[i].group) {
                state.selectedNodes.add(state.displayedRows[i].id);
              }
            }
          }
        }),

        setCellRanges: (ranges) => set((state) => {
          state.cellRanges = ranges as any;
        }),

        setFocusedCell: (cell) => set((state) => {
          state.focusedCell = cell as any;
        }),

        // ============================================================================
        // Grouping Actions
        // ============================================================================

        setRowGroupColumns: (columns) => set((state) => {
          state.rowGroupColumns = columns;
        }),

        addRowGroupColumn: (field) => set((state) => {
          if (!state.rowGroupColumns.includes(field)) {
            state.rowGroupColumns.push(field);
          }
        }),

        removeRowGroupColumn: (field) => set((state) => {
          state.rowGroupColumns = state.rowGroupColumns.filter(f => f !== field);
        }),

        setPivotColumns: (columns) => set((state) => {
          state.pivotColumns = columns;
        }),

        setValueColumns: (columns) => set((state) => {
          state.valueColumns = columns;
        }),

        toggleGroupExpanded: (groupId) => set((state) => {
          if (state.expandedGroups.has(groupId)) {
            state.expandedGroups.delete(groupId);
          } else {
            state.expandedGroups.add(groupId);
          }
        }),

        expandAll: () => set((state) => {
          state.allRowNodes.forEach(node => {
            if (node.group) {
              state.expandedGroups.add(node.id);
            }
          });
        }),

        collapseAll: () => set((state) => {
          state.expandedGroups.clear();
        }),

        setPivotMode: (enabled) => set((state) => {
          state.pivotMode = enabled;
        }),

        // ============================================================================
        // Pinned Row Actions
        // ============================================================================

        setPinnedTopRows: (rows) => set((state) => {
          state.pinnedTopRows = rows.map((data, index) => ({
            id: `pinned-top-${index}`,
            data,
            rowIndex: index,
            level: 0,
            group: false,
            expanded: false,
            selectable: true,
            rowPinned: 'top' as const,
          })) as any;
        }),

        setPinnedBottomRows: (rows) => set((state) => {
          state.pinnedBottomRows = rows.map((data, index) => ({
            id: `pinned-bottom-${index}`,
            data,
            rowIndex: index,
            level: 0,
            group: false,
            expanded: false,
            selectable: true,
            rowPinned: 'bottom' as const,
          })) as any;
        }),

        // ============================================================================
        // Pagination Actions
        // ============================================================================

        setCurrentPage: (page) => set((state) => {
          state.currentPage = page;
        }),

        setPageSize: (size) => set((state) => {
          state.pageSize = size;
          state.currentPage = 0; // Reset to first page
        }),

        goToNextPage: () => set((state) => {
          const totalPages = Math.ceil(state.displayedRows.length / state.pageSize);
          if (state.currentPage < totalPages - 1) {
            state.currentPage += 1;
          }
        }),

        goToPreviousPage: () => set((state) => {
          if (state.currentPage > 0) {
            state.currentPage -= 1;
          }
        }),

        goToFirstPage: () => set((state) => {
          state.currentPage = 0;
        }),

        goToLastPage: () => set((state) => {
          const totalPages = Math.ceil(state.displayedRows.length / state.pageSize);
          state.currentPage = Math.max(0, totalPages - 1);
        }),

        // ============================================================================
        // Editing Actions
        // ============================================================================

        startEditing: (rowIndex, column) => set((state) => {
          state.editingCell = { rowIndex, column } as any;
        }),

        stopEditing: (_cancel) => set((state) => {
          state.editingCell = null;
        }),

        setCellValue: (nodeId, field, value, recordUndo = true) => set((state) => {
          const node = state.allRowNodes.find(n => n.id === nodeId);
          if (node) {
            const oldValue = (node.data as Record<string, any>)[field];
            (node.data as Record<string, any>)[field] = value;

            if (recordUndo && transactionInProgress) {
              transactionInProgress.changes.push({
                nodeId,
                field,
                oldValue,
                newValue: value,
              });
            }
          }
        }),

        // ============================================================================
        // UI Actions
        // ============================================================================

        setSideBarOpen: (open) => set((state) => {
          state.sideBarOpen = open;
        }),

        setActiveSideBarPanel: (panel) => set((state) => {
          state.activeSideBarPanel = panel;
          if (panel) {
            state.sideBarOpen = true;
          }
        }),

        showContextMenu: (x, y, rowNode, column) => set((state) => {
          state.contextMenu = { x, y, rowNode, column } as any;
        }),

        hideContextMenu: () => set((state) => {
          state.contextMenu = null;
        }),

        // ============================================================================
        // Chart Actions
        // ============================================================================

        addChart: (id, chart) => set((state) => {
          state.charts.set(id, chart);
        }),

        removeChart: (id) => set((state) => {
          state.charts.delete(id);
        }),

        // ============================================================================
        // Undo/Redo Actions
        // ============================================================================

        undo: () => {
          const state = get();
          if (state.undoStack.length === 0) return null;

          const action = state.undoStack[state.undoStack.length - 1];

          set((draft) => {
            draft.undoStack.pop();
            draft.redoStack.push(action);

            // Apply inverse changes
            action.changes.forEach(change => {
              const node = draft.allRowNodes.find(n => n.id === change.nodeId);
              if (node) {
                (node.data as Record<string, any>)[change.field] = change.oldValue;
              }
            });
          });

          return action.changes.map(c => ({ ...c, newValue: c.oldValue, oldValue: c.newValue }));
        },

        redo: () => {
          const state = get();
          if (state.redoStack.length === 0) return null;

          const action = state.redoStack[state.redoStack.length - 1];

          set((draft) => {
            draft.redoStack.pop();
            draft.undoStack.push(action);

            // Apply changes
            action.changes.forEach(change => {
              const node = draft.allRowNodes.find(n => n.id === change.nodeId);
              if (node) {
                (node.data as Record<string, any>)[change.field] = change.newValue;
              }
            });
          });

          return action.changes;
        },

        recordChange: (change) => {
          if (transactionInProgress) {
            transactionInProgress.changes.push(change);
          }
        },

        beginTransaction: (type) => {
          const id = `tx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          transactionInProgress = { id, type, changes: [] };
          return id;
        },

        commitTransaction: (id) => set((state) => {
          if (transactionInProgress && transactionInProgress.id === id && transactionInProgress.changes.length > 0) {
            state.undoStack.push({
              id: transactionInProgress.id,
              type: transactionInProgress.type,
              changes: transactionInProgress.changes,
              timestamp: Date.now(),
            });
            state.redoStack = []; // Clear redo stack on new action

            // Limit stack size
            if (state.undoStack.length > 100) {
              state.undoStack.shift();
            }
          }
          transactionInProgress = null;
        }),

        // ============================================================================
        // Loading Actions
        // ============================================================================

        setLoading: (loading, message = '') => set((state) => {
          state.isLoading = loading;
          state.loadingOverlayMessage = message;
        }),

        // ============================================================================
        // Reset
        // ============================================================================

        resetState: () => set(createInitialState<T>()),
      }))
    )
  );
};

// ============================================================================
// Default Store Instance
// ============================================================================

export type GridStore<T = any> = ReturnType<typeof createGridStore<T>>;

// Selector hooks for optimal performance
export const createSelectors = <T>(store: GridStore<T>) => ({
  useRowData: () => store((s) => s.rowData),
  useDisplayedRows: () => store((s) => s.displayedRows),
  useSelectedNodes: () => store((s) => s.selectedNodes),
  useSortModel: () => store((s) => s.sortModel),
  useFilterModel: () => store((s) => s.filterModel),
  useEditingCell: () => store((s) => s.editingCell),
  usePagination: () => store((s) => ({ currentPage: s.currentPage, pageSize: s.pageSize })),
  useIsLoading: () => store((s) => s.isLoading),
  useFocusedCell: () => store((s) => s.focusedCell),
  useColumnWidths: () => store((s) => s.columnWidths),
  usePinnedRows: () => store((s) => ({ top: s.pinnedTopRows, bottom: s.pinnedBottomRows })),
});
