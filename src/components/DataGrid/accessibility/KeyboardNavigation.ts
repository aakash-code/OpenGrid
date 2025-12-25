// ============================================================================
// Keyboard Navigation - Full Keyboard Support for Grid
// ============================================================================

import type { GridApi, ColumnApi, RowNode, ColumnDef } from '../types';

// ============================================================================
// Types
// ============================================================================

export interface CellPosition {
  rowIndex: number;
  colIndex: number;
}

export interface KeyboardNavigationConfig {
  /** Enable cell navigation with arrow keys */
  enableCellNavigation?: boolean;
  /** Enable row selection with Space */
  enableRowSelection?: boolean;
  /** Enable cell editing with Enter/F2 */
  enableCellEditing?: boolean;
  /** Enable page navigation with Page Up/Down */
  enablePageNavigation?: boolean;
  /** Enable jump to first/last with Home/End */
  enableJumpNavigation?: boolean;
  /** Enable Ctrl+A for select all */
  enableSelectAll?: boolean;
  /** Enable Escape to deselect */
  enableEscape?: boolean;
  /** Tab navigation mode */
  tabNavigation?: 'cell' | 'row' | 'none';
  /** Page size for Page Up/Down */
  pageSize?: number;
  /** Wrap navigation at edges */
  wrapNavigation?: boolean;
  /** Custom key handlers */
  customHandlers?: Map<string, KeyHandler>;
}

export type KeyHandler = (
  event: KeyboardEvent,
  context: KeyboardContext
) => boolean | void;

export interface KeyboardContext {
  api: GridApi;
  columnApi: ColumnApi;
  focusedCell: CellPosition | null;
  displayedRows: RowNode[];
  displayedColumns: ColumnDef[];
  isEditing: boolean;
  selectedNodes: Set<string>;
}

export interface KeyboardNavigationState {
  focusedCell: CellPosition | null;
  isNavigating: boolean;
  lastKeyTime: number;
}

// ============================================================================
// Keyboard Navigation Manager
// ============================================================================

export class KeyboardNavigationManager {
  private config: Required<KeyboardNavigationConfig>;
  private state: KeyboardNavigationState;
  private container: HTMLElement | null = null;
  private api: GridApi | null = null;
  private columnApi: ColumnApi | null = null;
  private getContext: (() => KeyboardContext) | null = null;
  private onFocusChange: ((cell: CellPosition | null) => void) | null = null;
  private onEditStart: ((cell: CellPosition) => void) | null = null;
  private boundHandleKeyDown: (e: KeyboardEvent) => void;

  constructor(config: KeyboardNavigationConfig = {}) {
    this.config = {
      enableCellNavigation: true,
      enableRowSelection: true,
      enableCellEditing: true,
      enablePageNavigation: true,
      enableJumpNavigation: true,
      enableSelectAll: true,
      enableEscape: true,
      tabNavigation: 'cell',
      pageSize: 10,
      wrapNavigation: false,
      customHandlers: new Map(),
      ...config,
    };

    this.state = {
      focusedCell: null,
      isNavigating: false,
      lastKeyTime: 0,
    };

    this.boundHandleKeyDown = this.handleKeyDown.bind(this);
  }

  /**
   * Initialize keyboard navigation
   */
  init(options: {
    container: HTMLElement;
    api: GridApi;
    columnApi: ColumnApi;
    getContext: () => KeyboardContext;
    onFocusChange?: (cell: CellPosition | null) => void;
    onEditStart?: (cell: CellPosition) => void;
  }): void {
    this.container = options.container;
    this.api = options.api;
    this.columnApi = options.columnApi;
    this.getContext = options.getContext;
    this.onFocusChange = options.onFocusChange || null;
    this.onEditStart = options.onEditStart || null;

    this.container.addEventListener('keydown', this.boundHandleKeyDown);
    this.container.setAttribute('tabindex', '0');
    this.container.setAttribute('role', 'grid');
  }

  /**
   * Destroy keyboard navigation
   */
  destroy(): void {
    if (this.container) {
      this.container.removeEventListener('keydown', this.boundHandleKeyDown);
    }
    this.container = null;
    this.api = null;
    this.columnApi = null;
    this.getContext = null;
  }

  /**
   * Focus a specific cell
   */
  focusCell(rowIndex: number, colIndex: number): void {
    const context = this.getContext?.();
    if (!context) return;

    const { displayedRows, displayedColumns } = context;

    // Clamp to valid range
    const clampedRow = Math.max(0, Math.min(rowIndex, displayedRows.length - 1));
    const clampedCol = Math.max(0, Math.min(colIndex, displayedColumns.length - 1));

    this.state.focusedCell = { rowIndex: clampedRow, colIndex: clampedCol };
    this.onFocusChange?.(this.state.focusedCell);

    // Ensure cell is visible
    this.scrollCellIntoView(clampedRow, clampedCol);
  }

  /**
   * Clear focus
   */
  clearFocus(): void {
    this.state.focusedCell = null;
    this.onFocusChange?.(null);
  }

  /**
   * Get focused cell
   */
  getFocusedCell(): CellPosition | null {
    return this.state.focusedCell;
  }

  /**
   * Handle keyboard events
   */
  private handleKeyDown(event: KeyboardEvent): void {
    const context = this.getContext?.();
    if (!context) return;

    // Check for custom handlers first
    const customHandler = this.config.customHandlers.get(this.getKeyCombo(event));
    if (customHandler) {
      const handled = customHandler(event, context);
      if (handled) {
        event.preventDefault();
        return;
      }
    }

    // Don't handle if in editing mode (let editor handle it)
    if (context.isEditing) {
      // Only handle Escape and Tab in editing mode
      if (event.key === 'Escape' || event.key === 'Tab') {
        // Let the editor handle it
      }
      return;
    }

    // Handle navigation keys
    switch (event.key) {
      case 'ArrowUp':
        if (this.config.enableCellNavigation) {
          event.preventDefault();
          this.navigate(0, -1, event);
        }
        break;

      case 'ArrowDown':
        if (this.config.enableCellNavigation) {
          event.preventDefault();
          this.navigate(0, 1, event);
        }
        break;

      case 'ArrowLeft':
        if (this.config.enableCellNavigation) {
          event.preventDefault();
          this.navigate(-1, 0, event);
        }
        break;

      case 'ArrowRight':
        if (this.config.enableCellNavigation) {
          event.preventDefault();
          this.navigate(1, 0, event);
        }
        break;

      case 'Tab':
        if (this.config.tabNavigation === 'cell') {
          event.preventDefault();
          this.navigate(event.shiftKey ? -1 : 1, 0, event);
        } else if (this.config.tabNavigation === 'row') {
          event.preventDefault();
          this.navigate(0, event.shiftKey ? -1 : 1, event);
        }
        break;

      case 'PageUp':
        if (this.config.enablePageNavigation) {
          event.preventDefault();
          this.navigate(0, -this.config.pageSize, event);
        }
        break;

      case 'PageDown':
        if (this.config.enablePageNavigation) {
          event.preventDefault();
          this.navigate(0, this.config.pageSize, event);
        }
        break;

      case 'Home':
        if (this.config.enableJumpNavigation) {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            // Ctrl+Home: Go to first cell
            this.focusCell(0, 0);
          } else {
            // Home: Go to first column
            this.focusCell(this.state.focusedCell?.rowIndex || 0, 0);
          }
        }
        break;

      case 'End':
        if (this.config.enableJumpNavigation) {
          event.preventDefault();
          if (event.ctrlKey || event.metaKey) {
            // Ctrl+End: Go to last cell
            this.focusCell(
              context.displayedRows.length - 1,
              context.displayedColumns.length - 1
            );
          } else {
            // End: Go to last column
            this.focusCell(
              this.state.focusedCell?.rowIndex || 0,
              context.displayedColumns.length - 1
            );
          }
        }
        break;

      case 'Enter':
      case 'F2':
        if (this.config.enableCellEditing && this.state.focusedCell) {
          event.preventDefault();
          this.onEditStart?.(this.state.focusedCell);
        }
        break;

      case ' ':
        if (this.config.enableRowSelection && this.state.focusedCell) {
          event.preventDefault();
          this.toggleRowSelection(context);
        }
        break;

      case 'Escape':
        if (this.config.enableEscape) {
          event.preventDefault();
          this.api?.deselectAll();
          this.clearFocus();
        }
        break;

      case 'a':
      case 'A':
        if (this.config.enableSelectAll && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          this.api?.selectAll();
        }
        break;

      case 'c':
      case 'C':
        if (event.ctrlKey || event.metaKey) {
          // Allow copy - don't prevent default
        }
        break;

      case 'v':
      case 'V':
        if (event.ctrlKey || event.metaKey) {
          // Allow paste - don't prevent default
        }
        break;
    }
  }

  /**
   * Navigate relative to current position
   */
  private navigate(deltaCol: number, deltaRow: number, event: KeyboardEvent): void {
    const context = this.getContext?.();
    if (!context) return;

    const { displayedRows, displayedColumns } = context;
    const { focusedCell } = this.state;

    // If no cell focused, start from 0,0
    if (!focusedCell) {
      this.focusCell(0, 0);
      return;
    }

    let newRow = focusedCell.rowIndex + deltaRow;
    let newCol = focusedCell.colIndex + deltaCol;

    // Handle wrapping
    if (this.config.wrapNavigation) {
      if (newCol < 0) {
        newCol = displayedColumns.length - 1;
        newRow--;
      } else if (newCol >= displayedColumns.length) {
        newCol = 0;
        newRow++;
      }

      if (newRow < 0) {
        newRow = displayedRows.length - 1;
      } else if (newRow >= displayedRows.length) {
        newRow = 0;
      }
    } else {
      // Clamp to bounds
      newRow = Math.max(0, Math.min(newRow, displayedRows.length - 1));
      newCol = Math.max(0, Math.min(newCol, displayedColumns.length - 1));
    }

    // Handle selection with Shift
    if (event.shiftKey && this.config.enableRowSelection) {
      this.extendSelection(focusedCell.rowIndex, newRow, context);
    }

    this.focusCell(newRow, newCol);
  }

  /**
   * Toggle row selection
   */
  private toggleRowSelection(context: KeyboardContext): void {
    if (!this.state.focusedCell) return;

    const { displayedRows, selectedNodes } = context;
    const row = displayedRows[this.state.focusedCell.rowIndex];
    if (!row) return;

    const isSelected = selectedNodes.has(row.id);
    if (isSelected) {
      this.api?.deselectNode(row);
    } else {
      this.api?.selectNode(row, true);
    }
  }

  /**
   * Extend selection range
   */
  private extendSelection(
    fromRow: number,
    toRow: number,
    context: KeyboardContext
  ): void {
    const { displayedRows } = context;
    const start = Math.min(fromRow, toRow);
    const end = Math.max(fromRow, toRow);

    for (let i = start; i <= end; i++) {
      const row = displayedRows[i];
      if (row) {
        this.api?.selectNode(row, true);
      }
    }
  }

  /**
   * Scroll cell into view
   */
  private scrollCellIntoView(rowIndex: number, colIndex: number): void {
    // Implementation depends on virtual scroller
    // This should be connected to the grid's scroll handling
    this.api?.ensureIndexVisible(rowIndex);
    this.columnApi?.ensureColumnVisible(colIndex);
  }

  /**
   * Get key combo string
   */
  private getKeyCombo(event: KeyboardEvent): string {
    const parts: string[] = [];
    if (event.ctrlKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    if (event.metaKey) parts.push('Meta');
    parts.push(event.key);
    return parts.join('+');
  }

  /**
   * Add custom key handler
   */
  addHandler(keyCombo: string, handler: KeyHandler): void {
    this.config.customHandlers.set(keyCombo, handler);
  }

  /**
   * Remove custom key handler
   */
  removeHandler(keyCombo: string): void {
    this.config.customHandlers.delete(keyCombo);
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<KeyboardNavigationConfig>): void {
    Object.assign(this.config, config);
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useRef, useCallback, useEffect } from 'react';

export interface UseKeyboardNavigationOptions extends KeyboardNavigationConfig {
  containerRef: React.RefObject<HTMLElement>;
  api: GridApi;
  columnApi: ColumnApi;
  displayedRows: RowNode[];
  displayedColumns: ColumnDef[];
  isEditing: boolean;
  selectedNodes: Set<string>;
  onFocusChange?: (cell: CellPosition | null) => void;
  onEditStart?: (cell: CellPosition) => void;
}

export function useKeyboardNavigation(options: UseKeyboardNavigationOptions) {
  const managerRef = useRef<KeyboardNavigationManager | null>(null);
  const focusedCellRef = useRef<CellPosition | null>(null);

  const getContext = useCallback((): KeyboardContext => ({
    api: options.api,
    columnApi: options.columnApi,
    focusedCell: focusedCellRef.current,
    displayedRows: options.displayedRows,
    displayedColumns: options.displayedColumns,
    isEditing: options.isEditing,
    selectedNodes: options.selectedNodes,
  }), [options.api, options.columnApi, options.displayedRows, options.displayedColumns, options.isEditing, options.selectedNodes]);

  useEffect(() => {
    if (!options.containerRef.current) return;

    if (!managerRef.current) {
      managerRef.current = new KeyboardNavigationManager(options);
    }

    managerRef.current.init({
      container: options.containerRef.current,
      api: options.api,
      columnApi: options.columnApi,
      getContext,
      onFocusChange: (cell) => {
        focusedCellRef.current = cell;
        options.onFocusChange?.(cell);
      },
      onEditStart: options.onEditStart,
    });

    return () => {
      managerRef.current?.destroy();
    };
  }, [options.containerRef.current, options.api, options.columnApi]);

  const focusCell = useCallback((rowIndex: number, colIndex: number) => {
    managerRef.current?.focusCell(rowIndex, colIndex);
  }, []);

  const clearFocus = useCallback(() => {
    managerRef.current?.clearFocus();
  }, []);

  const getFocusedCell = useCallback(() => {
    return managerRef.current?.getFocusedCell() || null;
  }, []);

  return {
    focusCell,
    clearFocus,
    getFocusedCell,
    manager: managerRef.current,
  };
}

export default KeyboardNavigationManager;
