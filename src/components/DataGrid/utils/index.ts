import { v4 as uuidv4 } from 'uuid';
import type {
  RowNode,
  ColumnDef,
  SortModel,
  FilterModel,
  AggregationType,
  ValueGetterParams,
  GridApi,
  ColumnApi,
} from '../types';

// ============================================================================
// Row Node Creation
// ============================================================================

export function createRowNodes<T>(
  rowData: T[],
  getRowId?: (params: { data: T; level: number }) => string,
  rowHeight: number = 40
): RowNode<T>[] {
  let currentTop = 0;

  return rowData.map((data, index) => {
    const id = getRowId?.({ data, level: 0 }) ?? uuidv4();
    const node: RowNode<T> = {
      id,
      data,
      rowIndex: index,
      level: 0,
      rowHeight,
      rowTop: currentTop,
      selected: false,
      expanded: false,
      group: false,
    };
    currentTop += rowHeight;
    return node;
  });
}

// ============================================================================
// Grouping
// ============================================================================

export function groupRows<T>(
  nodes: RowNode<T>[],
  groupColumns: string[],
  expandedGroups: Set<string>,
  aggFunctions: Map<string, AggregationType | ((values: any[]) => any)>
): RowNode<T>[] {
  if (groupColumns.length === 0) {
    return nodes;
  }

  const result: RowNode<T>[] = [];
  const groupMap = new Map<string, RowNode<T>[]>();

  // Group by first column
  const groupField = groupColumns[0];
  nodes.forEach(node => {
    const value = node.data[groupField as keyof T];
    const key = String(value);
    if (!groupMap.has(key)) {
      groupMap.set(key, []);
    }
    groupMap.get(key)!.push(node);
  });

  // Create group nodes
  groupMap.forEach((children, key) => {
    const groupId = `group-${groupField}-${key}`;
    const isExpanded = expandedGroups.has(groupId);

    // Calculate aggregations
    const aggData: Record<string, any> = {};
    aggFunctions.forEach((aggFunc, field) => {
      const values = children.map(c => c.data[field as keyof T]);
      aggData[field] = calculateAggregation(values, aggFunc);
    });

    const groupNode: RowNode<T> = {
      id: groupId,
      data: { [groupField]: key } as T,
      rowIndex: result.length,
      level: 0,
      group: true,
      expanded: isExpanded,
      children: children,
      allChildrenCount: children.length,
      allLeafChildren: children,
      aggData,
      groupData: { [groupField]: key },
    };

    result.push(groupNode);

    if (isExpanded) {
      // Recursively group children if more group columns
      if (groupColumns.length > 1) {
        const nestedGrouped = groupRows(
          children.map(c => ({ ...c, level: c.level + 1 })),
          groupColumns.slice(1),
          expandedGroups,
          aggFunctions
        );
        nestedGrouped.forEach(n => {
          n.parent = groupNode;
          result.push(n);
        });
      } else {
        children.forEach(child => {
          child.parent = groupNode;
          child.level = 1;
          result.push(child);
        });
      }
    }
  });

  return result;
}

export function calculateAggregation(
  values: any[],
  aggFunc: AggregationType | ((values: any[]) => any)
): any {
  if (typeof aggFunc === 'function') {
    return aggFunc(values);
  }

  const numericValues = values.filter(v => typeof v === 'number' && !isNaN(v));

  switch (aggFunc) {
    case 'sum':
      return numericValues.reduce((a, b) => a + b, 0);
    case 'avg':
      return numericValues.length > 0
        ? numericValues.reduce((a, b) => a + b, 0) / numericValues.length
        : 0;
    case 'count':
      return values.length;
    case 'min':
      return numericValues.length > 0 ? Math.min(...numericValues) : null;
    case 'max':
      return numericValues.length > 0 ? Math.max(...numericValues) : null;
    case 'first':
      return values[0];
    case 'last':
      return values[values.length - 1];
    default:
      return null;
  }
}

// ============================================================================
// Pivot
// ============================================================================

export interface PivotResult<T> {
  rows: RowNode<T>[];
  columns: ColumnDef<T>[];
}

export function createPivotData<T>(
  nodes: RowNode<T>[],
  rowGroupColumns: string[],
  pivotColumns: string[],
  valueColumns: string[],
  aggFunctions: Map<string, AggregationType>
): PivotResult<T> {
  if (pivotColumns.length === 0 || valueColumns.length === 0) {
    return { rows: nodes, columns: [] };
  }

  // Get unique pivot values
  const pivotField = pivotColumns[0];
  const uniquePivotValues = [...new Set(nodes.map(n => String(n.data[pivotField as keyof T])))];

  // Create pivot columns
  const pivotColumnDefs: ColumnDef<T>[] = [];
  uniquePivotValues.forEach(pivotValue => {
    valueColumns.forEach(valueField => {
      const aggFunc = aggFunctions.get(valueField) || 'sum';
      pivotColumnDefs.push({
        field: `${pivotValue}_${valueField}`,
        headerName: `${pivotValue} - ${valueField}`,
        aggFunc,
        enableValue: true,
      });
    });
  });

  // Group rows and calculate pivot values
  const rowGroupField = rowGroupColumns[0];
  const groupedData = new Map<string, Map<string, any[]>>();

  nodes.forEach(node => {
    const rowKey = rowGroupField ? String(node.data[rowGroupField as keyof T]) : 'all';
    const pivotKey = String(node.data[pivotField as keyof T]);

    if (!groupedData.has(rowKey)) {
      groupedData.set(rowKey, new Map());
    }

    if (!groupedData.get(rowKey)!.has(pivotKey)) {
      groupedData.get(rowKey)!.set(pivotKey, []);
    }

    groupedData.get(rowKey)!.get(pivotKey)!.push(node.data);
  });

  // Create result rows
  const resultRows: RowNode<T>[] = [];
  let rowIndex = 0;

  groupedData.forEach((pivotData, rowKey) => {
    const rowData: any = rowGroupField ? { [rowGroupField]: rowKey } : {};

    uniquePivotValues.forEach(pivotValue => {
      const values = pivotData.get(pivotValue) || [];
      valueColumns.forEach(valueField => {
        const aggFunc = aggFunctions.get(valueField) || 'sum';
        const fieldValues = values.map(v => v[valueField]);
        rowData[`${pivotValue}_${valueField}`] = calculateAggregation(fieldValues, aggFunc);
      });
    });

    resultRows.push({
      id: `pivot-${rowKey}`,
      data: rowData as T,
      rowIndex: rowIndex++,
      level: 0,
      group: false,
    });
  });

  return { rows: resultRows, columns: pivotColumnDefs };
}

// ============================================================================
// Tree Data
// ============================================================================

export function createTreeNodes<T>(
  rowData: T[],
  getDataPath: (data: T) => string[],
  expandedGroups: Set<string>
): RowNode<T>[] {
  const nodeMap = new Map<string, RowNode<T>>();
  const rootNodes: RowNode<T>[] = [];
  let rowIndex = 0;

  // First pass: create all nodes
  rowData.forEach((data, idx) => {
    const path = getDataPath(data);
    const fullPath = path.join('/');

    const node: RowNode<T> = {
      id: fullPath,
      data,
      rowIndex: idx,
      level: path.length - 1,
      group: false,
      expanded: expandedGroups.has(fullPath),
      children: [],
    };

    nodeMap.set(fullPath, node);
  });

  // Second pass: build tree structure
  nodeMap.forEach((node, fullPath) => {
    const path = fullPath.split('/');
    if (path.length === 1) {
      rootNodes.push(node);
    } else {
      const parentPath = path.slice(0, -1).join('/');
      const parent = nodeMap.get(parentPath);
      if (parent) {
        parent.children = parent.children || [];
        parent.children.push(node);
        parent.group = true;
        node.parent = parent;
      } else {
        rootNodes.push(node);
      }
    }
  });

  // Flatten tree based on expanded state
  const flattenTree = (nodes: RowNode<T>[], level: number): RowNode<T>[] => {
    const result: RowNode<T>[] = [];
    nodes.forEach(node => {
      node.rowIndex = rowIndex++;
      node.level = level;
      result.push(node);

      if (node.expanded && node.children && node.children.length > 0) {
        result.push(...flattenTree(node.children, level + 1));
      }
    });
    return result;
  };

  return flattenTree(rootNodes, 0);
}

// ============================================================================
// Sorting
// ============================================================================

export function sortRows<T>(
  nodes: RowNode<T>[],
  sortModel: SortModel[],
  columnDefs: ColumnDef<T>[],
  api?: GridApi<T>,
  columnApi?: ColumnApi
): RowNode<T>[] {
  if (sortModel.length === 0) {
    return nodes;
  }

  return [...nodes].sort((a, b) => {
    for (const sort of sortModel) {
      const column = columnDefs.find(c => c.field === sort.colId);
      if (!column) continue;

      let valueA: any;
      let valueB: any;

      if (column.valueGetter && api && columnApi) {
        const params: ValueGetterParams<T> = {
          data: a.data,
          node: a,
          column,
          colDef: column,
          api,
          columnApi,
          context: {},
          getValue: (field) => a.data[field as keyof T],
        };
        valueA = column.valueGetter(params);
        valueB = column.valueGetter({ ...params, data: b.data, node: b, getValue: (field) => b.data[field as keyof T] });
      } else {
        valueA = a.data[sort.colId as keyof T];
        valueB = b.data[sort.colId as keyof T];
      }

      let comparison = 0;

      if (valueA == null && valueB == null) comparison = 0;
      else if (valueA == null) comparison = 1;
      else if (valueB == null) comparison = -1;
      else if (typeof valueA === 'string' && typeof valueB === 'string') {
        comparison = valueA.localeCompare(valueB);
      } else if (typeof valueA === 'number' && typeof valueB === 'number') {
        comparison = valueA - valueB;
      } else if (valueA instanceof Date && valueB instanceof Date) {
        comparison = valueA.getTime() - valueB.getTime();
      } else {
        comparison = String(valueA).localeCompare(String(valueB));
      }

      if (comparison !== 0) {
        return sort.sort === 'desc' ? -comparison : comparison;
      }
    }
    return 0;
  });
}

// ============================================================================
// Filtering
// ============================================================================

export function filterRows<T>(
  nodes: RowNode<T>[],
  filterModel: FilterModel,
  quickFilterText: string,
  columnDefs: ColumnDef<T>[],
  api?: GridApi<T>,
  columnApi?: ColumnApi
): RowNode<T>[] {
  let result = nodes;

  // Apply column filters
  if (Object.keys(filterModel).length > 0) {
    result = result.filter(node => {
      return Object.entries(filterModel).every(([field, filter]) => {
        const column = columnDefs.find(c => c.field === field);
        if (!column) return true;

        let value: any;
        if (column.valueGetter && api && columnApi) {
          value = column.valueGetter({
            data: node.data,
            node,
            column,
            colDef: column,
            api,
            columnApi,
            context: {},
            getValue: (f) => node.data[f as keyof T],
          });
        } else {
          value = node.data[field as keyof T];
        }

        return matchesFilter(value, filter);
      });
    });
  }

  // Apply quick filter
  if (quickFilterText) {
    const searchText = quickFilterText.toLowerCase();
    result = result.filter(node => {
      return columnDefs.some(column => {
        const value = node.data[column.field as keyof T];
        return String(value ?? '').toLowerCase().includes(searchText);
      });
    });
  }

  return result;
}

function matchesFilter(value: any, filter: FilterModel[string]): boolean {
  const { filterType, type, filter: filterValue, filterTo, values } = filter;

  switch (filterType) {
    case 'text':
      return matchesTextFilter(String(value ?? ''), type!, String(filterValue ?? ''));

    case 'number':
      return matchesNumberFilter(Number(value), type!, Number(filterValue), Number(filterTo));

    case 'date':
      const dateValue = value instanceof Date ? value : new Date(value);
      const filterDate = new Date(filterValue);
      const filterToDate = filterTo ? new Date(filterTo) : null;
      return matchesDateFilter(dateValue, type!, filterDate, filterToDate);

    case 'set':
      return values?.includes(value) ?? true;

    case 'boolean':
      return value === filterValue;

    default:
      return true;
  }
}

function matchesTextFilter(value: string, type: string, filter: string): boolean {
  const lowerValue = value.toLowerCase();
  const lowerFilter = filter.toLowerCase();

  switch (type) {
    case 'equals':
      return lowerValue === lowerFilter;
    case 'notEqual':
      return lowerValue !== lowerFilter;
    case 'contains':
      return lowerValue.includes(lowerFilter);
    case 'notContains':
      return !lowerValue.includes(lowerFilter);
    case 'startsWith':
      return lowerValue.startsWith(lowerFilter);
    case 'endsWith':
      return lowerValue.endsWith(lowerFilter);
    case 'blank':
      return value.trim() === '';
    case 'notBlank':
      return value.trim() !== '';
    default:
      return true;
  }
}

function matchesNumberFilter(value: number, type: string, filter: number, filterTo?: number): boolean {
  switch (type) {
    case 'equals':
      return value === filter;
    case 'notEqual':
      return value !== filter;
    case 'lessThan':
      return value < filter;
    case 'lessThanOrEqual':
      return value <= filter;
    case 'greaterThan':
      return value > filter;
    case 'greaterThanOrEqual':
      return value >= filter;
    case 'inRange':
      return value >= filter && value <= (filterTo ?? filter);
    case 'blank':
      return isNaN(value);
    case 'notBlank':
      return !isNaN(value);
    default:
      return true;
  }
}

function matchesDateFilter(value: Date, type: string, filter: Date, filterTo?: Date | null): boolean {
  const valueTime = value.getTime();
  const filterTime = filter.getTime();
  const filterToTime = filterTo?.getTime();

  switch (type) {
    case 'equals':
      return isSameDay(value, filter);
    case 'notEqual':
      return !isSameDay(value, filter);
    case 'lessThan':
      return valueTime < filterTime;
    case 'greaterThan':
      return valueTime > filterTime;
    case 'inRange':
      return filterToTime ? valueTime >= filterTime && valueTime <= filterToTime : true;
    case 'blank':
      return isNaN(valueTime);
    case 'notBlank':
      return !isNaN(valueTime);
    default:
      return true;
  }
}

function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

// ============================================================================
// Pagination
// ============================================================================

export function paginateRows<T>(
  nodes: RowNode<T>[],
  currentPage: number,
  pageSize: number
): RowNode<T>[] {
  const start = currentPage * pageSize;
  const end = start + pageSize;
  return nodes.slice(start, end);
}

// ============================================================================
// Column Utilities
// ============================================================================

export function flattenColumnDefs<T>(columnDefs: ColumnDef<T>[]): ColumnDef<T>[] {
  const result: ColumnDef<T>[] = [];

  function flatten(cols: ColumnDef<T>[]) {
    cols.forEach(col => {
      if (col.children && col.children.length > 0) {
        flatten(col.children);
      } else {
        result.push(col);
      }
    });
  }

  flatten(columnDefs);
  return result;
}

export function calculateColumnWidths<T>(
  columns: ColumnDef<T>[],
  containerWidth: number
): Map<string, number> {
  const widths = new Map<string, number>();
  let totalFlex = 0;
  let totalFixedWidth = 0;

  // First pass: calculate total flex and fixed widths
  columns.forEach(col => {
    if (col.hide) return;

    if (col.flex) {
      totalFlex += col.flex;
    } else {
      const width = col.width || 150;
      totalFixedWidth += width;
      widths.set(col.field, width);
    }
  });

  // Second pass: distribute remaining width to flex columns
  const remainingWidth = containerWidth - totalFixedWidth;
  if (totalFlex > 0 && remainingWidth > 0) {
    columns.forEach(col => {
      if (col.hide || !col.flex) return;

      const flexWidth = (col.flex / totalFlex) * remainingWidth;
      const width = Math.max(col.minWidth || 50, Math.min(col.maxWidth || 500, flexWidth));
      widths.set(col.field, width);
    });
  }

  return widths;
}

// ============================================================================
// Value Formatting
// ============================================================================

export function formatValue<T>(
  value: any,
  column: ColumnDef<T>,
  node: RowNode<T>,
  api?: GridApi<T>,
  columnApi?: ColumnApi
): string {
  if (column.valueFormatter && api && columnApi) {
    return column.valueFormatter({
      value,
      data: node.data,
      node,
      column,
      colDef: column,
      api,
      columnApi,
      context: {},
    });
  }

  if (value == null) return '';

  switch (column.type) {
    case 'number':
      return typeof value === 'number' ? value.toLocaleString() : String(value);
    case 'currency':
      return typeof value === 'number'
        ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
        : String(value);
    case 'percentage':
      return typeof value === 'number' ? `${(value * 100).toFixed(2)}%` : String(value);
    case 'date':
      const date = value instanceof Date ? value : new Date(value);
      return isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
    case 'boolean':
      return value ? 'Yes' : 'No';
    default:
      return String(value);
  }
}

// ============================================================================
// Selection Utilities
// ============================================================================

export function getNodesInRange<T>(
  displayedRows: RowNode<T>[],
  startNode: RowNode<T>,
  endNode: RowNode<T>
): RowNode<T>[] {
  const startIdx = displayedRows.findIndex(n => n.id === startNode.id);
  const endIdx = displayedRows.findIndex(n => n.id === endNode.id);

  if (startIdx === -1 || endIdx === -1) return [];

  const minIdx = Math.min(startIdx, endIdx);
  const maxIdx = Math.max(startIdx, endIdx);

  return displayedRows.slice(minIdx, maxIdx + 1);
}

// ============================================================================
// Clipboard Utilities
// ============================================================================

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  }

  // Fallback for older browsers
  return new Promise((resolve, reject) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();

    try {
      document.execCommand('copy');
      resolve();
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(textarea);
    }
  });
}

export function readFromClipboard(): Promise<string> {
  if (navigator.clipboard && navigator.clipboard.readText) {
    return navigator.clipboard.readText();
  }

  return Promise.reject(new Error('Clipboard API not supported'));
}

// ============================================================================
// Cell Range Utilities
// ============================================================================

export function getCellsInRange<T>(
  range: { startRow: number; endRow: number; columns: ColumnDef<T>[] },
  displayedRows: RowNode<T>[]
): { node: RowNode<T>; column: ColumnDef<T> }[] {
  const cells: { node: RowNode<T>; column: ColumnDef<T> }[] = [];

  const minRow = Math.min(range.startRow, range.endRow);
  const maxRow = Math.max(range.startRow, range.endRow);

  for (let i = minRow; i <= maxRow; i++) {
    const node = displayedRows[i];
    if (node) {
      range.columns.forEach(column => {
        cells.push({ node, column });
      });
    }
  }

  return cells;
}

// ============================================================================
// Deep Clone Utility
// ============================================================================

export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (obj instanceof Date) {
    return new Date(obj.getTime()) as unknown as T;
  }

  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as unknown as T;
  }

  if (obj instanceof Map) {
    return new Map(Array.from(obj.entries()).map(([k, v]) => [k, deepClone(v)])) as unknown as T;
  }

  if (obj instanceof Set) {
    return new Set(Array.from(obj).map(item => deepClone(item))) as unknown as T;
  }

  const cloned = {} as T;
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }

  return cloned;
}

// ============================================================================
// Debounce Utility
// ============================================================================

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout);
    }

    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

// ============================================================================
// Throttle Utility
// ============================================================================

export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}
