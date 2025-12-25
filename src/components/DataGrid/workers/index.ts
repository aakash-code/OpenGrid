// ============================================================================
// Web Workers - Export Module
// ============================================================================

export {
  workerManager,
  useWorkerManager,
  type SortConfig,
  type FilterConfig,
  type AggregationConfig,
  type WorkerResult,
  type UseWorkerManagerOptions,
} from './workerManager';

// Worker types (for reference, workers are loaded separately)
export type { SortMessage, SortResult, SortColumn } from './sortWorker';
export type { FilterMessage, FilterResult, FilterModel, ColumnFilter, FilterOperator } from './filterWorker';
export type { AggregationMessage, AggregationResult, ValueColumnConfig, AggFunc, GroupedResult } from './aggregationWorker';
