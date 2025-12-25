// ============================================================================
// Sort Worker - Off-Main-Thread Sorting with Timsort
// ============================================================================

import type { SortDirection } from '../types';

interface SortMessage {
  type: 'sort';
  data: any[];
  sortModel: SortColumn[];
}

interface SortColumn {
  colId: string;
  sort: SortDirection;
  comparatorType?: 'string' | 'number' | 'date' | 'boolean' | 'default';
}

interface SortResult {
  type: 'sortResult';
  data: any[];
  duration: number;
}

interface SortError {
  type: 'error';
  error: string;
}

// ============================================================================
// Timsort Implementation (Hybrid Merge + Insertion Sort)
// ============================================================================

const MIN_MERGE = 32;

/**
 * Calculates minimum run length for Timsort
 */
function minRunLength(n: number): number {
  let r = 0;
  while (n >= MIN_MERGE) {
    r |= n & 1;
    n >>= 1;
  }
  return n + r;
}

/**
 * Insertion sort for small arrays or runs
 */
function insertionSort<T>(
  arr: T[],
  left: number,
  right: number,
  compare: (a: T, b: T) => number
): void {
  for (let i = left + 1; i <= right; i++) {
    const temp = arr[i];
    let j = i - 1;
    while (j >= left && compare(arr[j], temp) > 0) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = temp;
  }
}

/**
 * Merge two sorted runs
 */
function merge<T>(
  arr: T[],
  l: number,
  m: number,
  r: number,
  compare: (a: T, b: T) => number
): void {
  const len1 = m - l + 1;
  const len2 = r - m;
  const left = new Array(len1);
  const right = new Array(len2);

  for (let i = 0; i < len1; i++) {
    left[i] = arr[l + i];
  }
  for (let i = 0; i < len2; i++) {
    right[i] = arr[m + 1 + i];
  }

  let i = 0;
  let j = 0;
  let k = l;

  while (i < len1 && j < len2) {
    if (compare(left[i], right[j]) <= 0) {
      arr[k] = left[i];
      i++;
    } else {
      arr[k] = right[j];
      j++;
    }
    k++;
  }

  while (i < len1) {
    arr[k] = left[i];
    i++;
    k++;
  }

  while (j < len2) {
    arr[k] = right[j];
    j++;
    k++;
  }
}

/**
 * Timsort - Hybrid sorting algorithm
 * O(n log n) worst case, O(n) best case for nearly sorted data
 */
function timsort<T>(arr: T[], compare: (a: T, b: T) => number): T[] {
  const n = arr.length;

  if (n < 2) return arr;

  // For small arrays, use insertion sort directly
  if (n < MIN_MERGE) {
    insertionSort(arr, 0, n - 1, compare);
    return arr;
  }

  const minRun = minRunLength(n);

  // Sort individual runs using insertion sort
  for (let start = 0; start < n; start += minRun) {
    const end = Math.min(start + minRun - 1, n - 1);
    insertionSort(arr, start, end, compare);
  }

  // Merge runs
  for (let size = minRun; size < n; size = 2 * size) {
    for (let left = 0; left < n; left += 2 * size) {
      const mid = Math.min(n - 1, left + size - 1);
      const right = Math.min(left + 2 * size - 1, n - 1);

      if (mid < right) {
        merge(arr, left, mid, right, compare);
      }
    }
  }

  return arr;
}

// ============================================================================
// Type-Specific Comparators (Predefined, No Dynamic Evaluation)
// ============================================================================

/**
 * String comparator with natural sorting
 */
function stringCompare(a: any, b: any): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;

  const strA = String(a).toLowerCase();
  const strB = String(b).toLowerCase();
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Number comparator
 */
function numberCompare(a: any, b: any): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;

  const numA = typeof a === 'number' ? a : parseFloat(a);
  const numB = typeof b === 'number' ? b : parseFloat(b);

  if (isNaN(numA) && isNaN(numB)) return 0;
  if (isNaN(numA)) return 1;
  if (isNaN(numB)) return -1;

  return numA - numB;
}

/**
 * Date comparator
 */
function dateCompare(a: any, b: any): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;

  const dateA = a instanceof Date ? a.getTime() : Date.parse(a);
  const dateB = b instanceof Date ? b.getTime() : Date.parse(b);

  if (isNaN(dateA) && isNaN(dateB)) return 0;
  if (isNaN(dateA)) return 1;
  if (isNaN(dateB)) return -1;

  return dateA - dateB;
}

/**
 * Boolean comparator
 */
function booleanCompare(a: any, b: any): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;

  const boolA = Boolean(a);
  const boolB = Boolean(b);

  return boolA === boolB ? 0 : boolA ? -1 : 1;
}

/**
 * Default comparator with type inference
 */
function defaultCompare(a: any, b: any): number {
  // Handle null/undefined
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;

  // Number comparison
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  // Date comparison
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }

  // Check if values look like dates
  if (typeof a === 'string' && typeof b === 'string') {
    const dateA = Date.parse(a);
    const dateB = Date.parse(b);
    if (!isNaN(dateA) && !isNaN(dateB)) {
      return dateA - dateB;
    }
  }

  // Boolean comparison
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return a === b ? 0 : a ? -1 : 1;
  }

  // String comparison (case-insensitive)
  const strA = String(a).toLowerCase();
  const strB = String(b).toLowerCase();
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Get comparator by type
 */
function getComparator(comparatorType?: string): (a: any, b: any) => number {
  switch (comparatorType) {
    case 'string':
      return stringCompare;
    case 'number':
      return numberCompare;
    case 'date':
      return dateCompare;
    case 'boolean':
      return booleanCompare;
    default:
      return defaultCompare;
  }
}

/**
 * Creates a multi-column comparator
 */
function createMultiColumnComparator(
  sortModel: SortColumn[]
): (a: any, b: any) => number {
  return (rowA: any, rowB: any) => {
    for (const { colId, sort, comparatorType } of sortModel) {
      const valueA = rowA[colId];
      const valueB = rowB[colId];

      const comparator = getComparator(comparatorType);
      let result = comparator(valueA, valueB);

      // Apply sort direction
      if (sort === 'desc') {
        result = -result;
      }

      if (result !== 0) {
        return result;
      }
    }
    return 0;
  };
}

// ============================================================================
// Worker Message Handler
// ============================================================================

self.onmessage = (event: MessageEvent<SortMessage>) => {
  const { type, data, sortModel } = event.data;

  if (type !== 'sort') {
    return;
  }

  const startTime = performance.now();

  try {
    // Create a copy to avoid mutating original
    const sortedData = [...data];

    if (sortModel.length === 0) {
      // No sort, return as-is
      const result: SortResult = {
        type: 'sortResult',
        data: sortedData,
        duration: performance.now() - startTime,
      };
      self.postMessage(result);
      return;
    }

    // Create comparator and sort
    const comparator = createMultiColumnComparator(sortModel);
    timsort(sortedData, comparator);

    const result: SortResult = {
      type: 'sortResult',
      data: sortedData,
      duration: performance.now() - startTime,
    };

    self.postMessage(result);
  } catch (error) {
    const errorResult: SortError = {
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error during sort',
    };
    self.postMessage(errorResult);
  }
};

// Export for type checking (not used at runtime in worker)
export type { SortMessage, SortResult, SortColumn, SortError };
