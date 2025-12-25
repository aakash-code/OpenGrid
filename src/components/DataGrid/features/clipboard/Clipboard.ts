import type {
  RowNode,
  ColumnDef,
  CellRange,
  GridApi,
  ColumnApi,
  ClipboardParams,
} from '../../types';
import { formatValue, copyToClipboard, readFromClipboard } from '../../utils';

interface ClipboardContext<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  displayedRows: RowNode<T>[];
  displayedColumns: ColumnDef<T>[];
  selectedNodes: Set<string>;
  cellRanges: CellRange[];
  focusedCell: { rowIndex: number; column: ColumnDef<T> } | null;
  context?: any;
  onPasteValue: (nodeId: string, field: string, value: any) => void;
}

// ============================================================================
// Copy Operations
// ============================================================================

export function copySelectedCellsToClipboard<T>(
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): Promise<void> {
  const { cellRanges, displayedRows, api, columnApi, context } = ctx;

  if (cellRanges.length === 0) {
    return copySelectedRowsToClipboard(params, ctx);
  }

  const lines: string[] = [];
  const separator = params.columnSeparator || '\t';

  // Add headers if requested
  if (params.includeHeaders) {
    const range = cellRanges[0];
    const headerRow = range.columns.map(col => {
      if (params.processHeaderForClipboard) {
        return params.processHeaderForClipboard({
          column: col,
          api,
          columnApi,
          context,
        });
      }
      return col.headerName;
    });
    lines.push(headerRow.join(separator));
  }

  // Process each range
  cellRanges.forEach(range => {
    const minRow = Math.min(range.startRow.rowIndex, range.endRow.rowIndex);
    const maxRow = Math.max(range.startRow.rowIndex, range.endRow.rowIndex);

    for (let i = minRow; i <= maxRow; i++) {
      const node = displayedRows[i];
      if (!node) continue;

      const rowValues = range.columns.map(col => {
        let value = node.data[col.field as keyof T];

        if (col.valueGetter) {
          value = col.valueGetter({
            data: node.data,
            node,
            column: col,
            colDef: col,
            api,
            columnApi,
            context,
            getValue: (field) => node.data[field as keyof T],
          });
        }

        if (params.processCellForClipboard) {
          return params.processCellForClipboard({
            value,
            node,
            column: col,
            api,
            columnApi,
            context,
            type: 'body',
          });
        }

        return formatValue(value, col, node, api, columnApi);
      });

      lines.push(rowValues.join(separator));
    }
  });

  return copyToClipboard(lines.join('\n'));
}

export function copySelectedRowsToClipboard<T>(
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): Promise<void> {
  const { displayedRows, displayedColumns, selectedNodes, api, columnApi, context } = ctx;
  const separator = params.columnSeparator || '\t';
  const lines: string[] = [];

  // Get selected rows
  const selectedRows = displayedRows.filter(node => selectedNodes.has(node.id));

  if (selectedRows.length === 0) {
    return Promise.resolve();
  }

  // Add headers if requested
  if (params.includeHeaders) {
    const headerRow = displayedColumns.map(col => {
      if (params.processHeaderForClipboard) {
        return params.processHeaderForClipboard({
          column: col,
          api,
          columnApi,
          context,
        });
      }
      return col.headerName;
    });
    lines.push(headerRow.join(separator));
  }

  // Add data rows
  selectedRows.forEach(node => {
    const rowValues = displayedColumns.map(col => {
      let value = node.data[col.field as keyof T];

      if (col.valueGetter) {
        value = col.valueGetter({
          data: node.data,
          node,
          column: col,
          colDef: col,
          api,
          columnApi,
          context,
          getValue: (field) => node.data[field as keyof T],
        });
      }

      if (params.processCellForClipboard) {
        return params.processCellForClipboard({
          value,
          node,
          column: col,
          api,
          columnApi,
          context,
          type: 'body',
        });
      }

      return formatValue(value, col, node, api, columnApi);
    });

    lines.push(rowValues.join(separator));
  });

  return copyToClipboard(lines.join('\n'));
}

export function copySingleCellToClipboard<T>(
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): Promise<void> {
  const { focusedCell, displayedRows, api, columnApi, context } = ctx;

  if (!focusedCell) {
    return Promise.resolve();
  }

  const node = displayedRows[focusedCell.rowIndex];
  if (!node) {
    return Promise.resolve();
  }

  const col = focusedCell.column;
  let value: any = node.data[col.field as keyof T];

  if (col.valueGetter) {
    value = col.valueGetter({
      data: node.data,
      node,
      column: col,
      colDef: col,
      api,
      columnApi,
      context,
      getValue: (field) => node.data[field as keyof T],
    });
  }

  if (params.processCellForClipboard) {
    value = params.processCellForClipboard({
      value,
      node,
      column: col,
      api,
      columnApi,
      context,
      type: 'body',
    });
  } else {
    value = formatValue(value, col, node, api, columnApi);
  }

  return copyToClipboard(String(value ?? ''));
}

// ============================================================================
// Paste Operations
// ============================================================================

export async function pasteFromClipboard<T>(
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): Promise<void> {
  if (params.suppressClipboardPaste) {
    return;
  }

  const { focusedCell, cellRanges, displayedRows, displayedColumns, api, columnApi, context, onPasteValue } = ctx;

  try {
    const clipboardText = await readFromClipboard();
    if (!clipboardText) return;

    // Parse clipboard data
    const rows = clipboardText.split('\n');
    if (params.suppressLastEmptyLineOnPaste && rows[rows.length - 1] === '') {
      rows.pop();
    }

    const data = rows.map(row => row.split('\t'));

    // Determine start position
    let startRowIndex = 0;
    let startColIndex = 0;

    if (cellRanges.length > 0) {
      const range = cellRanges[0];
      startRowIndex = Math.min(range.startRow.rowIndex, range.endRow.rowIndex);
      startColIndex = displayedColumns.findIndex(c => c.field === range.startColumn.field);
    } else if (focusedCell) {
      startRowIndex = focusedCell.rowIndex;
      startColIndex = displayedColumns.findIndex(c => c.field === focusedCell.column.field);
    }

    // Paste data
    data.forEach((rowData, rowOffset) => {
      const targetRowIndex = startRowIndex + rowOffset;
      const node = displayedRows[targetRowIndex];
      if (!node || node.group) return;

      rowData.forEach((cellValue, colOffset) => {
        const targetColIndex = startColIndex + colOffset;
        const column = displayedColumns[targetColIndex];
        if (!column || column.suppressPaste) return;

        // Check if column is editable
        const isEditable = column.editable !== false && (
          typeof column.editable !== 'function' || column.editable({
            data: node.data,
            node,
            column,
            colDef: column,
            rowIndex: targetRowIndex,
            api,
            columnApi,
            context,
          })
        );

        if (!isEditable) return;

        // Process pasted value
        let parsedValue: any = cellValue;

        if (params.processCellFromClipboard) {
          parsedValue = params.processCellFromClipboard({
            value: cellValue,
            node,
            column,
            api,
            columnApi,
            context,
          });
        } else if (column.valueParser) {
          parsedValue = column.valueParser({
            oldValue: node.data[column.field as keyof T],
            newValue: cellValue,
            data: node.data,
            node,
            column,
            colDef: column,
            api,
            columnApi,
            context,
          });
        } else {
          // Auto-parse based on column type
          parsedValue = parseValueForColumn(cellValue, column);
        }

        onPasteValue(node.id, column.field, parsedValue);
      });
    });
  } catch (error) {
    console.error('Failed to paste from clipboard:', error);
  }
}

// ============================================================================
// Cut Operations
// ============================================================================

export async function cutSelectedCells<T>(
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): Promise<void> {
  // First copy
  await copySelectedCellsToClipboard(params, ctx);

  // Then clear the cells
  const { cellRanges, displayedRows, api, columnApi, context, onPasteValue } = ctx;

  cellRanges.forEach(range => {
    const minRow = Math.min(range.startRow.rowIndex, range.endRow.rowIndex);
    const maxRow = Math.max(range.startRow.rowIndex, range.endRow.rowIndex);

    for (let i = minRow; i <= maxRow; i++) {
      const node = displayedRows[i];
      if (!node || node.group) continue;

      range.columns.forEach(col => {
        if (col.suppressPaste) return;

        const isEditable = col.editable !== false && (
          typeof col.editable !== 'function' || col.editable({
            data: node.data,
            node,
            column: col,
            colDef: col,
            rowIndex: i,
            api,
            columnApi,
            context,
          })
        );

        if (isEditable) {
          onPasteValue(node.id, col.field, null);
        }
      });
    }
  });
}

// ============================================================================
// Fill Handle Operations
// ============================================================================

export function fillCellsFromDrag<T>(
  sourceRange: CellRange,
  targetRange: { startRow: number; endRow: number },
  _direction: 'down' | 'up' | 'right' | 'left',
  ctx: ClipboardContext<T>
): void {
  const { displayedRows, api, columnApi, context, onPasteValue } = ctx;

  const sourceMinRow = Math.min(sourceRange.startRow.rowIndex, sourceRange.endRow.rowIndex);
  const sourceMaxRow = Math.max(sourceRange.startRow.rowIndex, sourceRange.endRow.rowIndex);
  const sourceRowCount = sourceMaxRow - sourceMinRow + 1;

  // Get source values
  const sourceValues: any[][] = [];
  for (let i = sourceMinRow; i <= sourceMaxRow; i++) {
    const node = displayedRows[i];
    if (!node) continue;

    const rowValues = sourceRange.columns.map(col => {
      let value = node.data[col.field as keyof T];
      if (col.valueGetter) {
        value = col.valueGetter({
          data: node.data,
          node,
          column: col,
          colDef: col,
          api,
          columnApi,
          context,
          getValue: (field) => node.data[field as keyof T],
        });
      }
      return value;
    });
    sourceValues.push(rowValues);
  }

  // Fill target cells
  const targetMinRow = Math.min(targetRange.startRow, targetRange.endRow);
  const targetMaxRow = Math.max(targetRange.startRow, targetRange.endRow);

  for (let i = targetMinRow; i <= targetMaxRow; i++) {
    const node = displayedRows[i];
    if (!node || node.group) continue;

    const sourceRowIndex = (i - targetMinRow) % sourceRowCount;
    const rowValues = sourceValues[sourceRowIndex];

    sourceRange.columns.forEach((col, colIndex) => {
      const isEditable = col.editable !== false && (
        typeof col.editable !== 'function' || col.editable({
          data: node.data,
          node,
          column: col,
          colDef: col,
          rowIndex: i,
          api,
          columnApi,
          context,
        })
      );

      if (isEditable) {
        onPasteValue(node.id, col.field, rowValues[colIndex]);
      }
    });
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function parseValueForColumn<T>(value: string, column: ColumnDef<T>): any {
  if (value === '') return null;

  switch (column.type) {
    case 'number':
    case 'currency':
    case 'percentage':
      const num = parseFloat(value.replace(/[^0-9.-]/g, ''));
      return isNaN(num) ? null : num;

    case 'boolean':
      return value.toLowerCase() === 'true' || value === '1' || value.toLowerCase() === 'yes';

    case 'date':
      const date = new Date(value);
      return isNaN(date.getTime()) ? null : date;

    default:
      return value;
  }
}

// ============================================================================
// Keyboard Handler for Clipboard
// ============================================================================

export function handleClipboardKeyboard<T>(
  event: KeyboardEvent,
  params: ClipboardParams,
  ctx: ClipboardContext<T>
): boolean {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const modKey = isMac ? event.metaKey : event.ctrlKey;

  if (!modKey) return false;

  switch (event.key.toLowerCase()) {
    case 'c':
      event.preventDefault();
      if (ctx.cellRanges.length > 0) {
        copySelectedCellsToClipboard(params, ctx);
      } else if (ctx.selectedNodes.size > 0) {
        copySelectedRowsToClipboard(params, ctx);
      } else {
        copySingleCellToClipboard(params, ctx);
      }
      return true;

    case 'v':
      event.preventDefault();
      pasteFromClipboard(params, ctx);
      return true;

    case 'x':
      event.preventDefault();
      cutSelectedCells(params, ctx);
      return true;

    default:
      return false;
  }
}
