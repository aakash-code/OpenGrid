import * as XLSX from 'xlsx';
import type {
  ExcelExportParams,
  RowNode,
  ColumnDef,
  GridApi,
  ColumnApi,
} from '../../types';
import { formatValue } from '../../utils';

interface ExportContext<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  displayedRows: RowNode<T>[];
  displayedColumns: ColumnDef<T>[];
  selectedNodes: Set<string>;
  context?: any;
}

// ============================================================================
// Excel Export Implementation
// ============================================================================

export function exportDataAsExcel<T>(
  params: ExcelExportParams,
  ctx: ExportContext<T>
): void {
  const blob = getDataAsExcel(params, ctx);
  downloadBlob(blob, params.fileName || 'export.xlsx');
}

export function getDataAsExcel<T>(
  params: ExcelExportParams,
  ctx: ExportContext<T>
): Blob {
  const { api, columnApi, displayedRows, displayedColumns, selectedNodes, context } = ctx;

  // Determine which rows to export
  let rowsToExport = displayedRows;
  if (params.onlySelected || params.onlySelectedAllPages) {
    rowsToExport = displayedRows.filter(node => selectedNodes.has(node.id));
  }

  // Skip grouped rows if needed
  if (params.skipGroups) {
    rowsToExport = rowsToExport.filter(node => !node.group);
  }

  // Determine which columns to export
  let columnsToExport = displayedColumns;
  if (params.columnKeys && params.columnKeys.length > 0) {
    const keySet = new Set(params.columnKeys);
    columnsToExport = displayedColumns.filter(col => keySet.has(col.field));
  }

  // Filter out hidden columns unless allColumns is true
  if (!params.allColumns) {
    columnsToExport = columnsToExport.filter(col => !col.hide);
  }

  // Build worksheet data
  const wsData: any[][] = [];

  // Add prepend content
  if (params.prependContent) {
    params.prependContent.forEach(row => {
      wsData.push(row.map(cell => cell.data?.value ?? ''));
    });
  }

  // Add headers
  if (!params.skipHeader) {
    const headerRow = columnsToExport.map(col => {
      if (params.processHeaderCallback) {
        return params.processHeaderCallback({
          column: col,
          api,
          columnApi,
          context,
        });
      }
      return col.headerName;
    });
    wsData.push(headerRow);
  }

  // Add data rows
  rowsToExport.forEach((node) => {
    // Skip footer rows if needed
    if (params.skipFooters && node.footer) return;

    // Handle group rows
    if (node.group) {
      if (params.processRowGroupCallback) {
        const groupValue = params.processRowGroupCallback({
          node,
          api,
          columnApi,
          context,
        });
        wsData.push([groupValue]);
      } else {
        const groupField = Object.keys(node.groupData || {})[0];
        const groupValue = node.groupData?.[groupField];
        wsData.push([`${groupField}: ${groupValue} (${node.allChildrenCount} items)`]);
      }
      return;
    }

    // Regular data row
    const dataRow = columnsToExport.map(col => {
      let value: any = node.data[col.field as keyof T];

      // Use valueGetter if available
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

      // Use processCellCallback if provided
      if (params.processCellCallback) {
        return params.processCellCallback({
          value,
          node,
          column: col,
          api,
          columnApi,
          context,
          type: 'body',
        });
      }

      // Format value
      return formatValue(value, col, node, api, columnApi);
    });

    wsData.push(dataRow);
  });

  // Add append content
  if (params.appendContent) {
    params.appendContent.forEach(row => {
      wsData.push(row.map(cell => cell.data?.value ?? ''));
    });
  }

  // Create workbook and worksheet
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Apply column widths
  const colWidths = columnsToExport.map(col => ({
    wch: Math.max(col.headerName.length, 15),
  }));
  ws['!cols'] = colWidths;

  // Apply row heights
  if (params.headerRowHeight || params.rowHeight) {
    const rowHeights: { [key: number]: { hpt: number } } = {};
    if (params.headerRowHeight && !params.skipHeader) {
      rowHeights[0] = { hpt: params.headerRowHeight };
    }
    ws['!rows'] = Object.values(rowHeights);
  }

  // Freeze panes
  if (params.freezeRows || params.freezeColumns) {
    ws['!freeze'] = {
      xSplit: params.freezeColumns || 0,
      ySplit: params.freezeRows || 0,
    };
  }

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(wb, ws, params.sheetName || 'Sheet1');

  // Set workbook properties
  if (params.author) {
    wb.Props = {
      Author: params.author,
    };
  }

  // Generate blob
  const wbout = XLSX.write(wb, {
    bookType: params.exportMode === 'xml' ? 'xlml' : 'xlsx',
    type: 'array',
  });

  return new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// ============================================================================
// CSV Export Implementation
// ============================================================================

export function exportDataAsCsv<T>(
  params: ExcelExportParams,
  ctx: ExportContext<T>
): void {
  const csv = getDataAsCsv(params, ctx);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, params.fileName || 'export.csv');
}

export function getDataAsCsv<T>(
  params: ExcelExportParams,
  ctx: ExportContext<T>
): string {
  const { api, columnApi, displayedRows, displayedColumns, selectedNodes, context } = ctx;
  const separator = params.columnSeparator || ',';

  // Determine which rows to export
  let rowsToExport = displayedRows;
  if (params.onlySelected || params.onlySelectedAllPages) {
    rowsToExport = displayedRows.filter(node => selectedNodes.has(node.id));
  }

  if (params.skipGroups) {
    rowsToExport = rowsToExport.filter(node => !node.group);
  }

  // Determine which columns to export
  let columnsToExport = displayedColumns;
  if (params.columnKeys && params.columnKeys.length > 0) {
    const keySet = new Set(params.columnKeys);
    columnsToExport = displayedColumns.filter(col => keySet.has(col.field));
  }

  if (!params.allColumns) {
    columnsToExport = columnsToExport.filter(col => !col.hide);
  }

  const lines: string[] = [];

  // Add headers
  if (!params.skipHeader) {
    const headerRow = columnsToExport.map(col => {
      const headerValue = params.processHeaderCallback
        ? params.processHeaderCallback({ column: col, api, columnApi, context })
        : col.headerName;
      return escapeCsvValue(headerValue, params.suppressQuotes);
    });
    lines.push(headerRow.join(separator));
  }

  // Add data rows
  rowsToExport.forEach(node => {
    if (params.skipFooters && node.footer) return;

    if (node.group) {
      if (!params.skipGroups) {
        const groupField = Object.keys(node.groupData || {})[0];
        const groupValue = node.groupData?.[groupField];
        lines.push(escapeCsvValue(`${groupField}: ${groupValue}`, params.suppressQuotes));
      }
      return;
    }

    const dataRow = columnsToExport.map(col => {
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

      if (params.processCellCallback) {
        value = params.processCellCallback({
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

      return escapeCsvValue(String(value ?? ''), params.suppressQuotes);
    });

    lines.push(dataRow.join(separator));
  });

  return lines.join('\n');
}

// ============================================================================
// Helper Functions
// ============================================================================

function escapeCsvValue(value: string, suppressQuotes?: boolean): string {
  if (suppressQuotes) return value;

  // Escape quotes and wrap in quotes if needed
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// Export Menu Items
// ============================================================================

export function getExportMenuItems<T>(ctx: ExportContext<T>): Array<{
  name: string;
  action: () => void;
  icon?: string;
}> {
  return [
    {
      name: 'Export to Excel',
      action: () => exportDataAsExcel({}, ctx),
      icon: '📊',
    },
    {
      name: 'Export to CSV',
      action: () => exportDataAsCsv({}, ctx),
      icon: '📄',
    },
    {
      name: 'Export Selected to Excel',
      action: () => exportDataAsExcel({ onlySelected: true }, ctx),
      icon: '📊',
    },
    {
      name: 'Export Selected to CSV',
      action: () => exportDataAsCsv({ onlySelected: true }, ctx),
      icon: '📄',
    },
  ];
}
