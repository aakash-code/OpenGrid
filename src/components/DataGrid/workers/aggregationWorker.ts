// ============================================================================
// Aggregation Worker - Background Aggregation Calculations
// ============================================================================

interface AggregationMessage {
  type: 'aggregate';
  data: any[];
  groupFields: string[];
  valueColumns: ValueColumnConfig[];
  pivotFields?: string[];
}

interface ValueColumnConfig {
  field: string;
  aggFunc: AggFunc;
}

type AggFunc = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'first' | 'last' | 'countDistinct';

interface GroupedResult {
  groupKey: string;
  groupData: Record<string, any>;
  aggData: Record<string, number | string | null>;
  children: any[];
  childCount: number;
  level: number;
}

interface AggregationResult {
  type: 'aggregationResult';
  groups: GroupedResult[];
  totals: Record<string, number | string | null>;
  duration: number;
}

interface AggregationError {
  type: 'error';
  error: string;
}

// ============================================================================
// Aggregation Functions
// ============================================================================

/**
 * Sum aggregation
 */
function sum(values: any[]): number {
  return values.reduce((acc, val) => {
    const num = typeof val === 'number' ? val : parseFloat(val);
    return acc + (isNaN(num) ? 0 : num);
  }, 0);
}

/**
 * Average aggregation
 */
function avg(values: any[]): number {
  const validValues = values.filter(v => {
    const num = typeof v === 'number' ? v : parseFloat(v);
    return !isNaN(num);
  });

  if (validValues.length === 0) return 0;

  const total = sum(validValues);
  return total / validValues.length;
}

/**
 * Count aggregation
 */
function count(values: any[]): number {
  return values.length;
}

/**
 * Min aggregation
 */
function min(values: any[]): number | null {
  const numericValues = values
    .map(v => typeof v === 'number' ? v : parseFloat(v))
    .filter(v => !isNaN(v));

  if (numericValues.length === 0) return null;
  return Math.min(...numericValues);
}

/**
 * Max aggregation
 */
function max(values: any[]): number | null {
  const numericValues = values
    .map(v => typeof v === 'number' ? v : parseFloat(v))
    .filter(v => !isNaN(v));

  if (numericValues.length === 0) return null;
  return Math.max(...numericValues);
}

/**
 * First value aggregation
 */
function first(values: any[]): any {
  return values.length > 0 ? values[0] : null;
}

/**
 * Last value aggregation
 */
function last(values: any[]): any {
  return values.length > 0 ? values[values.length - 1] : null;
}

/**
 * Count distinct aggregation
 */
function countDistinct(values: any[]): number {
  const unique = new Set(values.map(v => v == null ? null : String(v)));
  return unique.size;
}

/**
 * Get aggregation function by name
 */
function getAggFunction(aggFunc: AggFunc): (values: any[]) => number | string | null {
  switch (aggFunc) {
    case 'sum':
      return sum;
    case 'avg':
      return avg;
    case 'count':
      return count;
    case 'min':
      return min;
    case 'max':
      return max;
    case 'first':
      return first;
    case 'last':
      return last;
    case 'countDistinct':
      return countDistinct;
    default:
      return sum;
  }
}

// ============================================================================
// Grouping Functions
// ============================================================================

/**
 * Create a unique group key from field values
 */
function createGroupKey(row: any, fields: string[]): string {
  return fields.map(f => {
    const val = row[f];
    return val == null ? '__null__' : String(val);
  }).join('|||');
}

/**
 * Parse group key back to field values
 */
function parseGroupKey(key: string, fields: string[]): Record<string, any> {
  const values = key.split('|||');
  const result: Record<string, any> = {};

  fields.forEach((field, index) => {
    const val = values[index];
    result[field] = val === '__null__' ? null : val;
  });

  return result;
}

/**
 * Calculate aggregations for a set of rows
 */
function calculateAggregations(
  rows: any[],
  valueColumns: ValueColumnConfig[]
): Record<string, number | string | null> {
  const result: Record<string, number | string | null> = {};

  for (const { field, aggFunc } of valueColumns) {
    const values = rows.map(row => row[field]);
    const fn = getAggFunction(aggFunc);
    result[field] = fn(values);
  }

  return result;
}

/**
 * Group data by specified fields with nested groups
 */
function groupData(
  data: any[],
  groupFields: string[],
  valueColumns: ValueColumnConfig[],
  level: number = 0
): GroupedResult[] {
  if (groupFields.length === 0 || data.length === 0) {
    return [];
  }

  const currentField = groupFields[0];
  const remainingFields = groupFields.slice(1);

  // Group by current field
  const groupMap = new Map<string, any[]>();

  for (const row of data) {
    const key = createGroupKey(row, [currentField]);
    if (!groupMap.has(key)) {
      groupMap.set(key, []);
    }
    groupMap.get(key)!.push(row);
  }

  // Create group results
  const groups: GroupedResult[] = [];

  for (const [key, children] of groupMap) {
    const groupKeyData = parseGroupKey(key, [currentField]);
    const aggData = calculateAggregations(children, valueColumns);

    const group: GroupedResult = {
      groupKey: key,
      groupData: groupKeyData,
      aggData,
      children: remainingFields.length > 0
        ? groupData(children, remainingFields, valueColumns, level + 1) as any
        : children,
      childCount: children.length,
      level,
    };

    groups.push(group);
  }

  // Sort groups by group value
  groups.sort((a, b) => {
    const valA = Object.values(a.groupData)[0];
    const valB = Object.values(b.groupData)[0];

    if (valA == null && valB == null) return 0;
    if (valA == null) return 1;
    if (valB == null) return -1;

    return String(valA).localeCompare(String(valB), undefined, { numeric: true });
  });

  return groups;
}

/**
 * Calculate grand totals
 */
function calculateTotals(
  data: any[],
  valueColumns: ValueColumnConfig[]
): Record<string, number | string | null> {
  return calculateAggregations(data, valueColumns);
}

// ============================================================================
// Pivot Support
// ============================================================================

interface PivotResult {
  pivotData: Record<string, Record<string, any>>;
  pivotHeaders: string[];
}

/**
 * Create pivot data structure
 */
function createPivotData(
  data: any[],
  rowGroupFields: string[],
  pivotFields: string[],
  valueColumns: ValueColumnConfig[]
): PivotResult {
  // Get unique pivot values
  const pivotValueSet = new Set<string>();
  for (const row of data) {
    const pivotKey = createGroupKey(row, pivotFields);
    pivotValueSet.add(pivotKey);
  }
  const pivotHeaders = Array.from(pivotValueSet).sort();

  // Group by row groups first
  const rowGroups = new Map<string, Map<string, any[]>>();

  for (const row of data) {
    const rowKey = createGroupKey(row, rowGroupFields);
    const pivotKey = createGroupKey(row, pivotFields);

    if (!rowGroups.has(rowKey)) {
      rowGroups.set(rowKey, new Map());
    }

    const pivotMap = rowGroups.get(rowKey)!;
    if (!pivotMap.has(pivotKey)) {
      pivotMap.set(pivotKey, []);
    }
    pivotMap.get(pivotKey)!.push(row);
  }

  // Calculate aggregations for each cell
  const pivotData: Record<string, Record<string, any>> = {};

  for (const [rowKey, pivotMap] of rowGroups) {
    pivotData[rowKey] = {};

    for (const [pivotKey, rows] of pivotMap) {
      const aggs = calculateAggregations(rows, valueColumns);
      pivotData[rowKey][pivotKey] = aggs;
    }
  }

  return { pivotData, pivotHeaders };
}

// ============================================================================
// Worker Message Handler
// ============================================================================

self.onmessage = (event: MessageEvent<AggregationMessage>) => {
  const { type, data, groupFields, valueColumns, pivotFields } = event.data;

  if (type !== 'aggregate') {
    return;
  }

  const startTime = performance.now();

  try {
    // Handle pivot mode
    if (pivotFields && pivotFields.length > 0) {
      const pivotResult = createPivotData(data, groupFields, pivotFields, valueColumns);
      const totals = calculateTotals(data, valueColumns);

      self.postMessage({
        type: 'pivotResult',
        ...pivotResult,
        totals,
        duration: performance.now() - startTime,
      });
      return;
    }

    // Standard grouping
    const groups = groupData(data, groupFields, valueColumns);
    const totals = calculateTotals(data, valueColumns);

    const result: AggregationResult = {
      type: 'aggregationResult',
      groups,
      totals,
      duration: performance.now() - startTime,
    };

    self.postMessage(result);
  } catch (error) {
    const errorResult: AggregationError = {
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error during aggregation',
    };
    self.postMessage(errorResult);
  }
};

// Export for type checking
export type {
  AggregationMessage,
  AggregationResult,
  ValueColumnConfig,
  AggFunc,
  GroupedResult,
};
