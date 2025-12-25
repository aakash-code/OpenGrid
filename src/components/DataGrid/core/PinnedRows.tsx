// ============================================================================
// Pinned Rows - Top and Bottom Pinned Row Support
// ============================================================================

import React, { memo } from 'react';
import { Row } from './Row';
import type { RowNode, ColumnDef, GridApi, ColumnApi } from '../types';

// ============================================================================
// Types
// ============================================================================

export type PinPosition = 'top' | 'bottom' | null;

export interface PinnedRowsProps<T = any> {
  /** Pinned rows data */
  pinnedRows: RowNode<T>[];
  /** Pin position */
  position: 'top' | 'bottom';
  /** Column definitions */
  columns: ColumnDef<T>[];
  /** Column widths map */
  columnWidths: Map<string, number>;
  /** Grid API */
  api: GridApi<T>;
  /** Column API */
  columnApi: ColumnApi;
  /** Selected node IDs */
  selectedNodes: Set<string>;
  /** Row height */
  rowHeight: number;
  /** Start index for row numbering */
  startIndex?: number;
  /** Custom row renderer */
  rowRenderer?: (props: PinnedRowRenderProps<T>) => React.ReactNode;
}

export interface PinnedRowRenderProps<T = any> {
  node: RowNode<T>;
  rowIndex: number;
  columns: ColumnDef<T>[];
  columnWidths: Map<string, number>;
  isSelected: boolean;
  style: React.CSSProperties;
}

export interface PinnedRowsManagerOptions {
  /** Initial pinned top rows */
  pinnedTopRowData?: any[];
  /** Initial pinned bottom rows */
  pinnedBottomRowData?: any[];
  /** Get row ID */
  getRowId?: (data: any) => string;
  /** On pinned rows change */
  onPinnedRowsChange?: (position: PinPosition, rows: any[]) => void;
}

// ============================================================================
// Pinned Rows Component
// ============================================================================

export const PinnedRows = memo(function PinnedRows<T = any>({
  pinnedRows,
  position,
  columns,
  columnWidths,
  api: _api,
  columnApi: _columnApi,
  selectedNodes,
  rowHeight,
  startIndex = 0,
  rowRenderer,
}: PinnedRowsProps<T>) {
  void _api; void _columnApi; // Mark as intentionally unused
  if (pinnedRows.length === 0) {
    return null;
  }

  const totalHeight = pinnedRows.length * rowHeight;

  return (
    <div
      className={`og-pinned-rows og-pinned-rows-${position}`}
      style={{
        height: totalHeight,
        position: 'sticky',
        [position]: 0,
        zIndex: 2,
        backgroundColor: 'var(--og-color-bg-pinned, #f0f7ff)',
      }}
    >
      {pinnedRows.map((node, index) => {
        const rowIndex = startIndex + index;
        const isSelected = selectedNodes.has(node.id);

        const style: React.CSSProperties = {
          position: 'absolute',
          top: index * rowHeight,
          left: 0,
          right: 0,
          height: rowHeight,
        };

        if (rowRenderer) {
          return (
            <React.Fragment key={node.id}>
              {rowRenderer({
                node,
                rowIndex,
                columns,
                columnWidths,
                isSelected,
                style,
              })}
            </React.Fragment>
          );
        }

        return (
          <Row
            key={node.id}
            node={node}
            rowIndex={rowIndex}
            columnWidths={columnWidths}
            style={style}
          />
        );
      })}
    </div>
  );
}) as <T>(props: PinnedRowsProps<T>) => React.ReactElement | null;

// ============================================================================
// Pinned Rows Manager Class
// ============================================================================

export class PinnedRowsManager<T = any> {
  private pinnedTopRows: RowNode<T>[] = [];
  private pinnedBottomRows: RowNode<T>[] = [];
  private options: Required<PinnedRowsManagerOptions>;
  private idCounter = 0;
  private listeners: Set<() => void> = new Set();

  constructor(options: PinnedRowsManagerOptions = {}) {
    this.options = {
      pinnedTopRowData: [],
      pinnedBottomRowData: [],
      getRowId: (data: any) => data.id || `pinned_${++this.idCounter}`,
      onPinnedRowsChange: () => {},
      ...options,
    };

    // Initialize from options
    if (this.options.pinnedTopRowData?.length) {
      this.setPinnedTopRowData(this.options.pinnedTopRowData);
    }
    if (this.options.pinnedBottomRowData?.length) {
      this.setPinnedBottomRowData(this.options.pinnedBottomRowData);
    }
  }

  /**
   * Create row node from data
   */
  private createRowNode(data: T, position: PinPosition, index: number): RowNode<T> {
    return {
      id: this.options.getRowId(data),
      data,
      rowIndex: index,
      level: 0,
      group: false,
      expanded: false,
      selectable: true,
      rowPinned: position,
    };
  }

  /**
   * Set pinned top row data
   */
  setPinnedTopRowData(data: T[]): void {
    this.pinnedTopRows = data.map((item, index) =>
      this.createRowNode(item, 'top', index)
    );
    this.notifyChange('top');
  }

  /**
   * Set pinned bottom row data
   */
  setPinnedBottomRowData(data: T[]): void {
    this.pinnedBottomRows = data.map((item, index) =>
      this.createRowNode(item, 'bottom', index)
    );
    this.notifyChange('bottom');
  }

  /**
   * Get pinned top rows
   */
  getPinnedTopRows(): RowNode<T>[] {
    return this.pinnedTopRows;
  }

  /**
   * Get pinned bottom rows
   */
  getPinnedBottomRows(): RowNode<T>[] {
    return this.pinnedBottomRows;
  }

  /**
   * Get pinned top row data
   */
  getPinnedTopRowData(): T[] {
    return this.pinnedTopRows.map(node => node.data);
  }

  /**
   * Get pinned bottom row data
   */
  getPinnedBottomRowData(): T[] {
    return this.pinnedBottomRows.map(node => node.data);
  }

  /**
   * Get total pinned row count
   */
  getPinnedRowCount(): number {
    return this.pinnedTopRows.length + this.pinnedBottomRows.length;
  }

  /**
   * Pin a row to top
   */
  pinRowToTop(rowId: string, allRows: RowNode<T>[]): boolean {
    const row = allRows.find(r => r.id === rowId);
    if (!row || row.rowPinned === 'top') return false;

    // Remove from bottom if pinned there
    this.pinnedBottomRows = this.pinnedBottomRows.filter(r => r.id !== rowId);

    // Add to top
    const pinnedNode = this.createRowNode(
      row.data,
      'top',
      this.pinnedTopRows.length
    );
    this.pinnedTopRows.push(pinnedNode);

    this.notifyChange('top');
    return true;
  }

  /**
   * Pin a row to bottom
   */
  pinRowToBottom(rowId: string, allRows: RowNode<T>[]): boolean {
    const row = allRows.find(r => r.id === rowId);
    if (!row || row.rowPinned === 'bottom') return false;

    // Remove from top if pinned there
    this.pinnedTopRows = this.pinnedTopRows.filter(r => r.id !== rowId);

    // Add to bottom
    const pinnedNode = this.createRowNode(
      row.data,
      'bottom',
      this.pinnedBottomRows.length
    );
    this.pinnedBottomRows.push(pinnedNode);

    this.notifyChange('bottom');
    return true;
  }

  /**
   * Unpin a row
   */
  unpinRow(rowId: string): boolean {
    const topIndex = this.pinnedTopRows.findIndex(r => r.id === rowId);
    if (topIndex !== -1) {
      this.pinnedTopRows.splice(topIndex, 1);
      this.reindex('top');
      this.notifyChange('top');
      return true;
    }

    const bottomIndex = this.pinnedBottomRows.findIndex(r => r.id === rowId);
    if (bottomIndex !== -1) {
      this.pinnedBottomRows.splice(bottomIndex, 1);
      this.reindex('bottom');
      this.notifyChange('bottom');
      return true;
    }

    return false;
  }

  /**
   * Check if a row is pinned
   */
  isRowPinned(rowId: string): PinPosition {
    if (this.pinnedTopRows.some(r => r.id === rowId)) return 'top';
    if (this.pinnedBottomRows.some(r => r.id === rowId)) return 'bottom';
    return null;
  }

  /**
   * Clear all pinned rows
   */
  clearPinnedRows(): void {
    this.pinnedTopRows = [];
    this.pinnedBottomRows = [];
    this.notifyChange(null);
  }

  /**
   * Reindex pinned rows after modification
   */
  private reindex(position: 'top' | 'bottom'): void {
    const rows = position === 'top' ? this.pinnedTopRows : this.pinnedBottomRows;
    rows.forEach((row, index) => {
      row.rowIndex = index;
    });
  }

  /**
   * Notify listeners of change
   */
  private notifyChange(position: PinPosition): void {
    const data = position === 'top'
      ? this.getPinnedTopRowData()
      : position === 'bottom'
        ? this.getPinnedBottomRowData()
        : [];

    this.options.onPinnedRowsChange(position, data);

    for (const listener of this.listeners) {
      listener();
    }
  }

  /**
   * Subscribe to changes
   */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Update pinned row data
   */
  updatePinnedRowData(rowId: string, data: Partial<T>): boolean {
    let found = false;

    for (const row of this.pinnedTopRows) {
      if (row.id === rowId) {
        row.data = { ...row.data, ...data } as T;
        found = true;
        break;
      }
    }

    if (!found) {
      for (const row of this.pinnedBottomRows) {
        if (row.id === rowId) {
          row.data = { ...row.data, ...data } as T;
          found = true;
          break;
        }
      }
    }

    if (found) {
      for (const listener of this.listeners) {
        listener();
      }
    }

    return found;
  }

  /**
   * Get a pinned row by ID
   */
  getPinnedRow(rowId: string): RowNode<T> | undefined {
    return (
      this.pinnedTopRows.find(r => r.id === rowId) ||
      this.pinnedBottomRows.find(r => r.id === rowId)
    );
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useRef, useState, useEffect, useCallback as useCallbackHook } from 'react';

export function usePinnedRows<T = any>(options?: PinnedRowsManagerOptions) {
  const managerRef = useRef<PinnedRowsManager<T> | null>(null);
  const [pinnedTopRows, setPinnedTopRows] = useState<RowNode<T>[]>([]);
  const [pinnedBottomRows, setPinnedBottomRows] = useState<RowNode<T>[]>([]);

  useEffect(() => {
    managerRef.current = new PinnedRowsManager<T>(options);

    const unsubscribe = managerRef.current.subscribe(() => {
      setPinnedTopRows([...managerRef.current!.getPinnedTopRows()]);
      setPinnedBottomRows([...managerRef.current!.getPinnedBottomRows()]);
    });

    // Initialize state
    setPinnedTopRows(managerRef.current.getPinnedTopRows());
    setPinnedBottomRows(managerRef.current.getPinnedBottomRows());

    return unsubscribe;
  }, []);

  const pinRowToTop = useCallbackHook((rowId: string, allRows: RowNode<T>[]) => {
    return managerRef.current?.pinRowToTop(rowId, allRows) ?? false;
  }, []);

  const pinRowToBottom = useCallbackHook((rowId: string, allRows: RowNode<T>[]) => {
    return managerRef.current?.pinRowToBottom(rowId, allRows) ?? false;
  }, []);

  const unpinRow = useCallbackHook((rowId: string) => {
    return managerRef.current?.unpinRow(rowId) ?? false;
  }, []);

  const isRowPinned = useCallbackHook((rowId: string) => {
    return managerRef.current?.isRowPinned(rowId) ?? null;
  }, []);

  const setPinnedTopRowData = useCallbackHook((data: T[]) => {
    managerRef.current?.setPinnedTopRowData(data);
  }, []);

  const setPinnedBottomRowData = useCallbackHook((data: T[]) => {
    managerRef.current?.setPinnedBottomRowData(data);
  }, []);

  const clearPinnedRows = useCallbackHook(() => {
    managerRef.current?.clearPinnedRows();
  }, []);

  return {
    pinnedTopRows,
    pinnedBottomRows,
    pinRowToTop,
    pinRowToBottom,
    unpinRow,
    isRowPinned,
    setPinnedTopRowData,
    setPinnedBottomRowData,
    clearPinnedRows,
    manager: managerRef.current,
  };
}

export default PinnedRows;
