// ============================================================================
// Filter Worker - Off-Main-Thread Filtering with Parallel Processing
// ============================================================================

interface FilterMessage {
  type: 'filter';
  data: any[];
  filterModel: FilterModel;
  quickFilterText?: string;
  quickFilterFields?: string[];
}

interface FilterModel {
  [field: string]: ColumnFilter;
}

interface ColumnFilter {
  filterType: 'text' | 'number' | 'date' | 'set' | 'boolean';
  type?: FilterOperator;
  filter?: any;
  filterTo?: any;
  values?: any[]; // For set filters
  condition1?: ConditionFilter;
  condition2?: ConditionFilter;
  operator?: 'AND' | 'OR';
}

interface ConditionFilter {
  type: FilterOperator;
  filter?: any;
  filterTo?: any;
}

type FilterOperator =
  | 'equals'
  | 'notEqual'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'lessThan'
  | 'lessThanOrEqual'
  | 'greaterThan'
  | 'greaterThanOrEqual'
  | 'inRange'
  | 'blank'
  | 'notBlank';

interface FilterResult {
  type: 'filterResult';
  data: any[];
  duration: number;
  totalFiltered: number;
}

interface FilterError {
  type: 'error';
  error: string;
}

// ============================================================================
// Filter Evaluators
// ============================================================================

/**
 * Check if value is blank (null, undefined, or empty string)
 */
function isBlank(value: any): boolean {
  return value === null || value === undefined || value === '';
}

/**
 * Normalize string for comparison
 */
function normalizeString(value: any): string {
  if (value == null) return '';
  return String(value).toLowerCase().trim();
}

/**
 * Normalize number for comparison
 */
function normalizeNumber(value: any): number | null {
  if (value == null || value === '') return null;
  const num = typeof value === 'number' ? value : parseFloat(value);
  return isNaN(num) ? null : num;
}

/**
 * Normalize date for comparison
 */
function normalizeDate(value: any): number | null {
  if (value == null || value === '') return null;
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
  return isNaN(timestamp) ? null : timestamp;
}

/**
 * Evaluate text filter condition
 */
function evaluateTextFilter(value: any, type: FilterOperator, filter: any): boolean {
  const normalizedValue = normalizeString(value);
  const normalizedFilter = normalizeString(filter);

  switch (type) {
    case 'equals':
      return normalizedValue === normalizedFilter;
    case 'notEqual':
      return normalizedValue !== normalizedFilter;
    case 'contains':
      return normalizedValue.includes(normalizedFilter);
    case 'notContains':
      return !normalizedValue.includes(normalizedFilter);
    case 'startsWith':
      return normalizedValue.startsWith(normalizedFilter);
    case 'endsWith':
      return normalizedValue.endsWith(normalizedFilter);
    case 'blank':
      return isBlank(value);
    case 'notBlank':
      return !isBlank(value);
    default:
      return true;
  }
}

/**
 * Evaluate number filter condition
 */
function evaluateNumberFilter(
  value: any,
  type: FilterOperator,
  filter: any,
  filterTo?: any
): boolean {
  if (type === 'blank') return isBlank(value);
  if (type === 'notBlank') return !isBlank(value);

  const numValue = normalizeNumber(value);
  const numFilter = normalizeNumber(filter);
  const numFilterTo = normalizeNumber(filterTo);

  if (numValue === null) return false;
  if (numFilter === null) return true; // blank/notBlank already handled above

  switch (type) {
    case 'equals':
      return numValue === numFilter;
    case 'notEqual':
      return numValue !== numFilter;
    case 'lessThan':
      return numFilter !== null && numValue < numFilter;
    case 'lessThanOrEqual':
      return numFilter !== null && numValue <= numFilter;
    case 'greaterThan':
      return numFilter !== null && numValue > numFilter;
    case 'greaterThanOrEqual':
      return numFilter !== null && numValue >= numFilter;
    case 'inRange':
      return numFilter !== null && numFilterTo !== null &&
             numValue >= numFilter && numValue <= numFilterTo;
    default:
      return true;
  }
}

/**
 * Evaluate date filter condition
 */
function evaluateDateFilter(
  value: any,
  type: FilterOperator,
  filter: any,
  filterTo?: any
): boolean {
  if (type === 'blank') return isBlank(value);
  if (type === 'notBlank') return !isBlank(value);

  const dateValue = normalizeDate(value);
  const dateFilter = normalizeDate(filter);
  const dateFilterTo = normalizeDate(filterTo);

  if (dateValue === null) return false;
  if (dateFilter === null) return true; // blank/notBlank already handled above

  switch (type) {
    case 'equals':
      // Compare dates at day level
      if (dateFilter === null) return false;
      const d1 = new Date(dateValue);
      const d2 = new Date(dateFilter);
      return d1.toDateString() === d2.toDateString();
    case 'notEqual':
      if (dateFilter === null) return true;
      const nd1 = new Date(dateValue);
      const nd2 = new Date(dateFilter);
      return nd1.toDateString() !== nd2.toDateString();
    case 'lessThan':
      return dateFilter !== null && dateValue < dateFilter;
    case 'lessThanOrEqual':
      return dateFilter !== null && dateValue <= dateFilter;
    case 'greaterThan':
      return dateFilter !== null && dateValue > dateFilter;
    case 'greaterThanOrEqual':
      return dateFilter !== null && dateValue >= dateFilter;
    case 'inRange':
      return dateFilter !== null && dateFilterTo !== null &&
             dateValue >= dateFilter && dateValue <= dateFilterTo;
    default:
      return true;
  }
}

/**
 * Evaluate set filter (value in list)
 */
function evaluateSetFilter(value: any, values: any[]): boolean {
  if (!values || values.length === 0) return true;

  // Handle null/undefined specially
  const normalizedValue = value == null ? null : String(value);
  const normalizedValues = values.map(v => v == null ? null : String(v));

  return normalizedValues.includes(normalizedValue);
}

/**
 * Evaluate boolean filter
 */
function evaluateBooleanFilter(value: any, filter: any): boolean {
  if (filter === null || filter === undefined) return true;
  return Boolean(value) === Boolean(filter);
}

/**
 * Evaluate a single condition
 */
function evaluateCondition(
  value: any,
  filterType: string,
  type: FilterOperator,
  filter: any,
  filterTo?: any
): boolean {
  switch (filterType) {
    case 'text':
      return evaluateTextFilter(value, type, filter);
    case 'number':
      return evaluateNumberFilter(value, type, filter, filterTo);
    case 'date':
      return evaluateDateFilter(value, type, filter, filterTo);
    default:
      return evaluateTextFilter(value, type, filter);
  }
}

/**
 * Evaluate a column filter (may have multiple conditions)
 */
function evaluateColumnFilter(value: any, columnFilter: ColumnFilter): boolean {
  const { filterType, type, filter, filterTo, values, condition1, condition2, operator } = columnFilter;

  // Set filter
  if (filterType === 'set' && values) {
    return evaluateSetFilter(value, values);
  }

  // Boolean filter
  if (filterType === 'boolean') {
    return evaluateBooleanFilter(value, filter);
  }

  // Combined conditions
  if (condition1 && condition2) {
    const result1 = evaluateCondition(value, filterType, condition1.type, condition1.filter, condition1.filterTo);
    const result2 = evaluateCondition(value, filterType, condition2.type, condition2.filter, condition2.filterTo);

    return operator === 'OR' ? result1 || result2 : result1 && result2;
  }

  // Single condition
  if (type) {
    return evaluateCondition(value, filterType, type, filter, filterTo);
  }

  return true;
}

/**
 * Evaluate quick filter (searches across multiple fields)
 */
function evaluateQuickFilter(row: any, quickFilterText: string, fields: string[]): boolean {
  if (!quickFilterText) return true;

  const searchText = quickFilterText.toLowerCase().trim();
  if (!searchText) return true;

  // Search terms (space-separated)
  const searchTerms = searchText.split(/\s+/).filter(t => t.length > 0);

  // Check if all search terms are found in any field
  return searchTerms.every(term => {
    return fields.some(field => {
      const value = row[field];
      if (value == null) return false;
      return String(value).toLowerCase().includes(term);
    });
  });
}

// ============================================================================
// Main Filter Function
// ============================================================================

/**
 * Filter data with all filters applied
 */
function filterData(
  data: any[],
  filterModel: FilterModel,
  quickFilterText?: string,
  quickFilterFields?: string[]
): any[] {
  const filterFields = Object.keys(filterModel);
  const hasFilters = filterFields.length > 0;
  const hasQuickFilter = !!quickFilterText;

  if (!hasFilters && !hasQuickFilter) {
    return data;
  }

  // Determine fields for quick filter
  const qfFields = quickFilterFields ||
    (data.length > 0 ? Object.keys(data[0]) : []);

  return data.filter(row => {
    // Apply column filters
    if (hasFilters) {
      for (const field of filterFields) {
        const value = row[field];
        const columnFilter = filterModel[field];

        if (!evaluateColumnFilter(value, columnFilter)) {
          return false;
        }
      }
    }

    // Apply quick filter
    if (hasQuickFilter) {
      if (!evaluateQuickFilter(row, quickFilterText!, qfFields)) {
        return false;
      }
    }

    return true;
  });
}

// ============================================================================
// Worker Message Handler
// ============================================================================

self.onmessage = (event: MessageEvent<FilterMessage>) => {
  const { type, data, filterModel, quickFilterText, quickFilterFields } = event.data;

  if (type !== 'filter') {
    return;
  }

  const startTime = performance.now();

  try {
    const filteredData = filterData(data, filterModel, quickFilterText, quickFilterFields);

    const result: FilterResult = {
      type: 'filterResult',
      data: filteredData,
      duration: performance.now() - startTime,
      totalFiltered: filteredData.length,
    };

    self.postMessage(result);
  } catch (error) {
    const errorResult: FilterError = {
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error during filter',
    };
    self.postMessage(errorResult);
  }
};

// Export for type checking
export type { FilterMessage, FilterResult, FilterModel, ColumnFilter, FilterOperator };
