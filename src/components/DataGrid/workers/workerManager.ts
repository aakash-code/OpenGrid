// ============================================================================
// Worker Manager - Coordinates Web Workers for Grid Operations
// ============================================================================

import type { SortDirection } from '../types';

// ============================================================================
// Types
// ============================================================================

export interface SortConfig {
  colId: string;
  sort: SortDirection;
  comparatorType?: 'string' | 'number' | 'date' | 'boolean' | 'default';
}

export interface FilterConfig {
  [field: string]: {
    filterType: 'text' | 'number' | 'date' | 'set' | 'boolean';
    type?: string;
    filter?: any;
    filterTo?: any;
    values?: any[];
    condition1?: { type: string; filter?: any; filterTo?: any };
    condition2?: { type: string; filter?: any; filterTo?: any };
    operator?: 'AND' | 'OR';
  };
}

export interface AggregationConfig {
  groupFields: string[];
  valueColumns: { field: string; aggFunc: string }[];
  pivotFields?: string[];
}

export interface WorkerResult<T> {
  data: T;
  duration: number;
}

type WorkerTask = {
  id: string;
  type: 'sort' | 'filter' | 'aggregate';
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  startTime: number;
};

// ============================================================================
// Worker Pool
// ============================================================================

class WorkerPool {
  private workers: Worker[] = [];
  private available: Worker[] = [];
  private taskQueue: Array<{ task: () => Promise<any>; resolve: (v: any) => void; reject: (e: Error) => void }> = [];
  private maxWorkers: number;
  private workerUrl: string;

  constructor(workerUrl: string, maxWorkers: number = navigator.hardwareConcurrency || 4) {
    this.workerUrl = workerUrl;
    this.maxWorkers = Math.min(maxWorkers, 8); // Cap at 8 workers
  }

  private createWorker(): Worker {
    const worker = new Worker(this.workerUrl, { type: 'module' });
    this.workers.push(worker);
    return worker;
  }

  async execute<T>(message: any): Promise<T> {
    return new Promise((resolve, reject) => {
      const worker = this.available.pop() || (this.workers.length < this.maxWorkers ? this.createWorker() : null);

      if (!worker) {
        // Queue task
        this.taskQueue.push({
          task: () => this.execute(message),
          resolve,
          reject,
        });
        return;
      }

      const handleMessage = (event: MessageEvent) => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        this.available.push(worker);
        this.processQueue();

        if (event.data.type === 'error') {
          reject(new Error(event.data.error));
        } else {
          resolve(event.data as T);
        }
      };

      const handleError = (error: ErrorEvent) => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        this.available.push(worker);
        this.processQueue();
        reject(new Error(error.message));
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);
      worker.postMessage(message);
    });
  }

  private processQueue(): void {
    if (this.taskQueue.length > 0 && this.available.length > 0) {
      const { task, resolve, reject } = this.taskQueue.shift()!;
      task().then(resolve).catch(reject);
    }
  }

  terminate(): void {
    this.workers.forEach(w => w.terminate());
    this.workers = [];
    this.available = [];
    this.taskQueue = [];
  }
}

// ============================================================================
// Worker Manager Singleton
// ============================================================================

class WorkerManager {
  private static instance: WorkerManager;
  private sortPool: WorkerPool | null = null;
  private filterPool: WorkerPool | null = null;
  private aggregationPool: WorkerPool | null = null;
  private pendingTasks: Map<string, WorkerTask> = new Map();
  private useWorkers: boolean = true;
  private initialized: boolean = false;

  private constructor() {
    // Check if Web Workers are supported
    this.useWorkers = typeof Worker !== 'undefined';
  }

  static getInstance(): WorkerManager {
    if (!WorkerManager.instance) {
      WorkerManager.instance = new WorkerManager();
    }
    return WorkerManager.instance;
  }

  /**
   * Initialize worker pools with worker URLs
   */
  initialize(options?: {
    sortWorkerUrl?: string;
    filterWorkerUrl?: string;
    aggregationWorkerUrl?: string;
    maxWorkers?: number;
  }): void {
    if (this.initialized || !this.useWorkers) return;

    const maxWorkers = options?.maxWorkers || Math.min(navigator.hardwareConcurrency || 4, 8);

    try {
      // Create inline worker URLs if not provided
      if (options?.sortWorkerUrl) {
        this.sortPool = new WorkerPool(options.sortWorkerUrl, maxWorkers);
      }
      if (options?.filterWorkerUrl) {
        this.filterPool = new WorkerPool(options.filterWorkerUrl, maxWorkers);
      }
      if (options?.aggregationWorkerUrl) {
        this.aggregationPool = new WorkerPool(options.aggregationWorkerUrl, maxWorkers);
      }

      this.initialized = true;
    } catch (error) {
      console.warn('Failed to initialize workers, falling back to main thread:', error);
      this.useWorkers = false;
    }
  }

  /**
   * Check if workers are available
   */
  get isWorkerEnabled(): boolean {
    return this.useWorkers && this.initialized;
  }

  /**
   * Sort data using web worker or main thread fallback
   */
  async sort<T>(
    data: T[],
    sortModel: SortConfig[]
  ): Promise<WorkerResult<T[]>> {
    const startTime = performance.now();

    // Use main thread for small datasets or if workers unavailable
    if (!this.sortPool || data.length < 1000) {
      return this.sortMainThread(data, sortModel, startTime);
    }

    try {
      const result = await this.sortPool.execute<{ data: T[]; duration: number }>({
        type: 'sort',
        data,
        sortModel,
      });

      return {
        data: result.data,
        duration: performance.now() - startTime,
      };
    } catch (error) {
      console.warn('Worker sort failed, falling back to main thread:', error);
      return this.sortMainThread(data, sortModel, startTime);
    }
  }

  /**
   * Main thread sorting fallback
   */
  private sortMainThread<T>(
    data: T[],
    sortModel: SortConfig[],
    startTime: number
  ): WorkerResult<T[]> {
    if (sortModel.length === 0) {
      return { data: [...data], duration: performance.now() - startTime };
    }

    const sorted = [...data].sort((a: any, b: any) => {
      for (const { colId, sort } of sortModel) {
        const valA = a[colId];
        const valB = b[colId];

        let result = 0;
        if (valA == null && valB == null) result = 0;
        else if (valA == null) result = 1;
        else if (valB == null) result = -1;
        else if (typeof valA === 'number' && typeof valB === 'number') {
          result = valA - valB;
        } else {
          result = String(valA).localeCompare(String(valB), undefined, { numeric: true });
        }

        if (sort === 'desc') result = -result;
        if (result !== 0) return result;
      }
      return 0;
    });

    return { data: sorted, duration: performance.now() - startTime };
  }

  /**
   * Filter data using web worker or main thread fallback
   */
  async filter<T>(
    data: T[],
    filterModel: FilterConfig,
    quickFilterText?: string,
    quickFilterFields?: string[]
  ): Promise<WorkerResult<T[]>> {
    const startTime = performance.now();

    // Use main thread for small datasets or if workers unavailable
    if (!this.filterPool || data.length < 1000) {
      return this.filterMainThread(data, filterModel, quickFilterText, quickFilterFields, startTime);
    }

    try {
      const result = await this.filterPool.execute<{ data: T[]; duration: number; totalFiltered: number }>({
        type: 'filter',
        data,
        filterModel,
        quickFilterText,
        quickFilterFields,
      });

      return {
        data: result.data,
        duration: performance.now() - startTime,
      };
    } catch (error) {
      console.warn('Worker filter failed, falling back to main thread:', error);
      return this.filterMainThread(data, filterModel, quickFilterText, quickFilterFields, startTime);
    }
  }

  /**
   * Main thread filtering fallback
   */
  private filterMainThread<T>(
    data: T[],
    filterModel: FilterConfig,
    quickFilterText: string | undefined,
    quickFilterFields: string[] | undefined,
    startTime: number
  ): WorkerResult<T[]> {
    const fields = Object.keys(filterModel);
    const hasFilters = fields.length > 0;
    const hasQuickFilter = !!quickFilterText;

    if (!hasFilters && !hasQuickFilter) {
      return { data: [...data], duration: performance.now() - startTime };
    }

    const qfFields = quickFilterFields || (data.length > 0 ? Object.keys(data[0] as any) : []);
    const searchTerms = quickFilterText?.toLowerCase().trim().split(/\s+/).filter(t => t) || [];

    const filtered = data.filter((row: any) => {
      // Apply column filters
      for (const field of fields) {
        const value = row[field];
        const filter = filterModel[field];

        if (filter.filterType === 'set' && filter.values) {
          const valStr = value == null ? null : String(value);
          if (!filter.values.map(v => v == null ? null : String(v)).includes(valStr)) {
            return false;
          }
        } else if (filter.type === 'contains' && filter.filter) {
          if (!String(value || '').toLowerCase().includes(String(filter.filter).toLowerCase())) {
            return false;
          }
        }
        // Add more filter types as needed
      }

      // Apply quick filter
      if (searchTerms.length > 0) {
        const matches = searchTerms.every(term =>
          qfFields.some(field => {
            const val = row[field];
            return val != null && String(val).toLowerCase().includes(term);
          })
        );
        if (!matches) return false;
      }

      return true;
    });

    return { data: filtered, duration: performance.now() - startTime };
  }

  /**
   * Aggregate data using web worker or main thread fallback
   */
  async aggregate<T>(
    data: T[],
    config: AggregationConfig
  ): Promise<WorkerResult<{ groups: any[]; totals: Record<string, any> }>> {
    const startTime = performance.now();

    // Use main thread for small datasets or if workers unavailable
    if (!this.aggregationPool || data.length < 500) {
      return this.aggregateMainThread(data, config, startTime);
    }

    try {
      const result = await this.aggregationPool.execute<{
        groups: any[];
        totals: Record<string, any>;
        duration: number;
      }>({
        type: 'aggregate',
        data,
        ...config,
      });

      return {
        data: { groups: result.groups, totals: result.totals },
        duration: performance.now() - startTime,
      };
    } catch (error) {
      console.warn('Worker aggregation failed, falling back to main thread:', error);
      return this.aggregateMainThread(data, config, startTime);
    }
  }

  /**
   * Main thread aggregation fallback
   */
  private aggregateMainThread<T>(
    data: T[],
    config: AggregationConfig,
    startTime: number
  ): WorkerResult<{ groups: any[]; totals: Record<string, any> }> {
    const { groupFields, valueColumns } = config;

    // Simple grouping implementation
    const groupMap = new Map<string, any[]>();

    for (const row of data as any[]) {
      const key = groupFields.map(f => row[f] ?? '__null__').join('|||');
      if (!groupMap.has(key)) {
        groupMap.set(key, []);
      }
      groupMap.get(key)!.push(row);
    }

    const groups: any[] = [];
    for (const [key, children] of groupMap) {
      const keyParts = key.split('|||');
      const groupData: Record<string, any> = {};
      groupFields.forEach((f, i) => {
        groupData[f] = keyParts[i] === '__null__' ? null : keyParts[i];
      });

      const aggData: Record<string, any> = {};
      for (const { field, aggFunc } of valueColumns) {
        const values = children.map(r => r[field]);
        switch (aggFunc) {
          case 'sum':
            aggData[field] = values.reduce((a, b) => a + (parseFloat(b) || 0), 0);
            break;
          case 'avg':
            const nums = values.filter(v => !isNaN(parseFloat(v)));
            aggData[field] = nums.length ? nums.reduce((a, b) => a + parseFloat(b), 0) / nums.length : 0;
            break;
          case 'count':
            aggData[field] = values.length;
            break;
          case 'min':
            aggData[field] = Math.min(...values.map(v => parseFloat(v) || Infinity));
            break;
          case 'max':
            aggData[field] = Math.max(...values.map(v => parseFloat(v) || -Infinity));
            break;
          default:
            aggData[field] = values.reduce((a, b) => a + (parseFloat(b) || 0), 0);
        }
      }

      groups.push({ groupKey: key, groupData, aggData, children, childCount: children.length });
    }

    // Calculate totals
    const totals: Record<string, any> = {};
    for (const { field, aggFunc } of valueColumns) {
      const values = (data as any[]).map(r => r[field]);
      switch (aggFunc) {
        case 'sum':
          totals[field] = values.reduce((a, b) => a + (parseFloat(b) || 0), 0);
          break;
        case 'avg':
          const nums = values.filter(v => !isNaN(parseFloat(v)));
          totals[field] = nums.length ? nums.reduce((a, b) => a + parseFloat(b), 0) / nums.length : 0;
          break;
        case 'count':
          totals[field] = values.length;
          break;
        default:
          totals[field] = values.reduce((a, b) => a + (parseFloat(b) || 0), 0);
      }
    }

    return {
      data: { groups, totals },
      duration: performance.now() - startTime,
    };
  }

  /**
   * Cancel a pending task
   */
  cancelTask(taskId: string): boolean {
    const task = this.pendingTasks.get(taskId);
    if (task) {
      task.reject(new Error('Task cancelled'));
      this.pendingTasks.delete(taskId);
      return true;
    }
    return false;
  }

  /**
   * Cancel all pending tasks
   */
  cancelAllTasks(): void {
    for (const [taskId, task] of this.pendingTasks) {
      task.reject(new Error('All tasks cancelled'));
      this.pendingTasks.delete(taskId);
    }
  }

  /**
   * Terminate all workers and clean up
   */
  terminate(): void {
    this.cancelAllTasks();
    this.sortPool?.terminate();
    this.filterPool?.terminate();
    this.aggregationPool?.terminate();
    this.sortPool = null;
    this.filterPool = null;
    this.aggregationPool = null;
    this.initialized = false;
  }

  /**
   * Get performance statistics
   */
  getStats(): {
    pendingTasks: number;
    workersEnabled: boolean;
    initialized: boolean;
  } {
    return {
      pendingTasks: this.pendingTasks.size,
      workersEnabled: this.useWorkers,
      initialized: this.initialized,
    };
  }
}

// ============================================================================
// Export singleton instance
// ============================================================================

export const workerManager = WorkerManager.getInstance();

// ============================================================================
// React Hook for Worker Manager
// ============================================================================

import { useEffect, useRef, useCallback } from 'react';

export interface UseWorkerManagerOptions {
  sortWorkerUrl?: string;
  filterWorkerUrl?: string;
  aggregationWorkerUrl?: string;
  maxWorkers?: number;
}

export function useWorkerManager(options?: UseWorkerManagerOptions) {
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current && options) {
      workerManager.initialize(options);
      initialized.current = true;
    }

    return () => {
      // Don't terminate on unmount as other components may use it
    };
  }, [options]);

  const sort = useCallback(<T>(data: T[], sortModel: SortConfig[]) => {
    return workerManager.sort(data, sortModel);
  }, []);

  const filter = useCallback(<T>(
    data: T[],
    filterModel: FilterConfig,
    quickFilterText?: string,
    quickFilterFields?: string[]
  ) => {
    return workerManager.filter(data, filterModel, quickFilterText, quickFilterFields);
  }, []);

  const aggregate = useCallback(<T>(data: T[], config: AggregationConfig) => {
    return workerManager.aggregate(data, config);
  }, []);

  return {
    sort,
    filter,
    aggregate,
    cancelAllTasks: workerManager.cancelAllTasks.bind(workerManager),
    getStats: workerManager.getStats.bind(workerManager),
    isWorkerEnabled: workerManager.isWorkerEnabled,
  };
}
