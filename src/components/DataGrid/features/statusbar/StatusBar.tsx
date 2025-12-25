import { useMemo } from 'react';
import { useGrid } from '../../context/GridContext';
import type { StatusPanelDef, StatusPanelParams } from '../../types';

// ============================================================================
// Status Bar Component
// ============================================================================

export function StatusBar() {
  const { options } = useGrid();

  const statusPanels = options.statusPanels || getDefaultStatusPanels();

  const leftPanels = statusPanels.filter(p => p.align === 'left' || !p.align);
  const centerPanels = statusPanels.filter(p => p.align === 'center');
  const rightPanels = statusPanels.filter(p => p.align === 'right');

  return (
    <div className="og-status-bar">
      <div className="og-status-bar-left">
        {leftPanels.map((panel, index) => (
          <StatusPanelWrapper key={panel.key || index} panel={panel} />
        ))}
      </div>
      <div className="og-status-bar-center">
        {centerPanels.map((panel, index) => (
          <StatusPanelWrapper key={panel.key || index} panel={panel} />
        ))}
      </div>
      <div className="og-status-bar-right">
        {rightPanels.map((panel, index) => (
          <StatusPanelWrapper key={panel.key || index} panel={panel} />
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// Status Panel Wrapper
// ============================================================================

interface StatusPanelWrapperProps {
  panel: StatusPanelDef;
}

function StatusPanelWrapper({ panel }: StatusPanelWrapperProps) {
  const { api, columnApi, options } = useGrid();

  const params: StatusPanelParams = {
    api,
    columnApi,
    context: options.context,
  };

  if (typeof panel.statusPanel === 'string') {
    return <BuiltInStatusPanel name={panel.statusPanel} params={{ ...params, ...panel.statusPanelParams }} />;
  }

  const PanelComponent = panel.statusPanel;
  return <PanelComponent {...params} {...panel.statusPanelParams} />;
}

// ============================================================================
// Built-in Status Panels
// ============================================================================

interface BuiltInStatusPanelProps {
  name: string;
  params: StatusPanelParams & Record<string, any>;
}

function BuiltInStatusPanel({ name, params }: BuiltInStatusPanelProps) {
  switch (name) {
    case 'agTotalRowCountComponent':
      return <TotalRowCountPanel {...params} />;
    case 'agFilteredRowCountComponent':
      return <FilteredRowCountPanel {...params} />;
    case 'agSelectedRowCountComponent':
      return <SelectedRowCountPanel {...params} />;
    case 'agAggregationComponent':
      return <AggregationPanel {...params} />;
    case 'agTotalAndFilteredRowCountComponent':
      return <TotalAndFilteredRowCountPanel {...params} />;
    default:
      return <span>Unknown panel: {name}</span>;
  }
}

// ============================================================================
// Total Row Count Panel
// ============================================================================

function TotalRowCountPanel(_params: StatusPanelParams) {
  const { state } = useGrid();

  return (
    <div className="og-status-panel og-status-panel-total-rows">
      <span className="og-status-panel-label">Total Rows:</span>
      <span className="og-status-panel-value">{state.allRowNodes.length.toLocaleString()}</span>
    </div>
  );
}

// ============================================================================
// Filtered Row Count Panel
// ============================================================================

function FilteredRowCountPanel(_params: StatusPanelParams) {
  const { state } = useGrid();

  return (
    <div className="og-status-panel og-status-panel-filtered-rows">
      <span className="og-status-panel-label">Filtered Rows:</span>
      <span className="og-status-panel-value">{state.displayedRows.length.toLocaleString()}</span>
    </div>
  );
}

// ============================================================================
// Selected Row Count Panel
// ============================================================================

function SelectedRowCountPanel(_params: StatusPanelParams) {
  const { state } = useGrid();

  return (
    <div className="og-status-panel og-status-panel-selected-rows">
      <span className="og-status-panel-label">Selected:</span>
      <span className="og-status-panel-value">{state.selectedNodes.size.toLocaleString()}</span>
    </div>
  );
}

// ============================================================================
// Total and Filtered Row Count Panel
// ============================================================================

function TotalAndFilteredRowCountPanel(_params: StatusPanelParams) {
  const { state } = useGrid();

  const totalRows = state.allRowNodes.length;
  const filteredRows = state.displayedRows.length;
  const isFiltered = totalRows !== filteredRows;

  return (
    <div className="og-status-panel og-status-panel-row-count">
      {isFiltered ? (
        <>
          <span className="og-status-panel-value">{filteredRows.toLocaleString()}</span>
          <span className="og-status-panel-label"> of </span>
          <span className="og-status-panel-value">{totalRows.toLocaleString()}</span>
          <span className="og-status-panel-label"> rows</span>
        </>
      ) : (
        <>
          <span className="og-status-panel-value">{totalRows.toLocaleString()}</span>
          <span className="og-status-panel-label"> rows</span>
        </>
      )}
    </div>
  );
}

// ============================================================================
// Aggregation Panel
// ============================================================================

interface AggregationPanelParams extends StatusPanelParams {
  aggFuncs?: ('sum' | 'avg' | 'count' | 'min' | 'max')[];
}

function AggregationPanel(params: AggregationPanelParams) {
  const { state } = useGrid();
  const aggFuncs = params.aggFuncs || ['count', 'sum', 'avg', 'min', 'max'];

  // Calculate aggregations for selected cells or range selection
  const aggregations = useMemo(() => {
    const results: Record<string, number | null> = {};

    // Get values from cell ranges
    let values: number[] = [];

    if (state.cellRanges.length > 0) {
      state.cellRanges.forEach(range => {
        const minRow = Math.min(range.startRow.rowIndex, range.endRow.rowIndex);
        const maxRow = Math.max(range.startRow.rowIndex, range.endRow.rowIndex);

        for (let i = minRow; i <= maxRow; i++) {
          const node = state.displayedRows[i];
          if (!node) continue;

          range.columns.forEach(col => {
            const value = node.data[col.field];
            if (typeof value === 'number' && !isNaN(value)) {
              values.push(value);
            }
          });
        }
      });
    } else if (state.selectedNodes.size > 0) {
      // Get values from selected rows
      state.displayedRows
        .filter(node => state.selectedNodes.has(node.id))
        .forEach(node => {
          state.displayedColumns.forEach(col => {
            const value = node.data[col.field];
            if (typeof value === 'number' && !isNaN(value)) {
              values.push(value);
            }
          });
        });
    }

    if (values.length === 0) {
      return null;
    }

    // Calculate aggregations
    if (aggFuncs.includes('count')) {
      results.count = values.length;
    }
    if (aggFuncs.includes('sum')) {
      results.sum = values.reduce((a, b) => a + b, 0);
    }
    if (aggFuncs.includes('avg')) {
      results.avg = values.reduce((a, b) => a + b, 0) / values.length;
    }
    if (aggFuncs.includes('min')) {
      results.min = Math.min(...values);
    }
    if (aggFuncs.includes('max')) {
      results.max = Math.max(...values);
    }

    return results;
  }, [state.cellRanges, state.selectedNodes, state.displayedRows, state.displayedColumns, aggFuncs]);

  if (!aggregations) {
    return (
      <div className="og-status-panel og-status-panel-aggregation">
        <span className="og-status-panel-placeholder">Select cells for aggregations</span>
      </div>
    );
  }

  return (
    <div className="og-status-panel og-status-panel-aggregation">
      {Object.entries(aggregations).map(([key, value]) => (
        <div key={key} className="og-status-agg-item">
          <span className="og-status-agg-label">{key.charAt(0).toUpperCase() + key.slice(1)}:</span>
          <span className="og-status-agg-value">
            {typeof value === 'number' ? formatAggValue(value, key) : '-'}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatAggValue(value: number, type: string): string {
  switch (type) {
    case 'count':
      return value.toLocaleString();
    case 'sum':
    case 'min':
    case 'max':
      return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
    case 'avg':
      return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    default:
      return value.toString();
  }
}

// ============================================================================
// Default Status Panels
// ============================================================================

function getDefaultStatusPanels(): StatusPanelDef[] {
  return [
    {
      statusPanel: 'agTotalAndFilteredRowCountComponent',
      align: 'left',
    },
    {
      statusPanel: 'agSelectedRowCountComponent',
      align: 'center',
    },
    {
      statusPanel: 'agAggregationComponent',
      align: 'right',
    },
  ];
}

// ============================================================================
// Pagination Status Panel
// ============================================================================

export function PaginationStatusPanel() {
  const { state, options, api } = useGrid();

  const { currentPage, pageSize, displayedRows } = state;
  const totalRows = displayedRows.length;
  const totalPages = Math.ceil(totalRows / pageSize);
  const startRow = currentPage * pageSize + 1;
  const endRow = Math.min((currentPage + 1) * pageSize, totalRows);

  if (!options.pagination) {
    return null;
  }

  return (
    <div className="og-pagination-panel">
      <div className="og-pagination-info">
        <span>{startRow.toLocaleString()}</span>
        <span> to </span>
        <span>{endRow.toLocaleString()}</span>
        <span> of </span>
        <span>{totalRows.toLocaleString()}</span>
      </div>

      <div className="og-pagination-controls">
        <button
          className="og-pagination-btn"
          onClick={() => api.paginationGoToFirstPage()}
          disabled={currentPage === 0}
          title="First Page"
        >
          ⏮
        </button>
        <button
          className="og-pagination-btn"
          onClick={() => api.paginationGoToPreviousPage()}
          disabled={currentPage === 0}
          title="Previous Page"
        >
          ◀
        </button>

        <span className="og-pagination-page-info">
          Page <strong>{currentPage + 1}</strong> of <strong>{totalPages}</strong>
        </span>

        <button
          className="og-pagination-btn"
          onClick={() => api.paginationGoToNextPage()}
          disabled={currentPage >= totalPages - 1}
          title="Next Page"
        >
          ▶
        </button>
        <button
          className="og-pagination-btn"
          onClick={() => api.paginationGoToLastPage()}
          disabled={currentPage >= totalPages - 1}
          title="Last Page"
        >
          ⏭
        </button>
      </div>

      {options.paginationPageSizeSelector && (
        <div className="og-pagination-page-size">
          <select
            value={pageSize}
            onChange={(e) => api.paginationSetPageSize(parseInt(e.target.value))}
            className="og-pagination-select"
          >
            {(Array.isArray(options.paginationPageSizeSelector)
              ? options.paginationPageSizeSelector
              : [10, 25, 50, 100]
            ).map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
