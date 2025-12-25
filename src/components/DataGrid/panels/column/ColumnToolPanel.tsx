import { useState, useCallback, useMemo } from 'react';
import { useGrid } from '../../context/GridContext';
import type { ColumnDef, ColumnState } from '../../types';
import clsx from 'clsx';

// ============================================================================
// Column Tool Panel
// ============================================================================

export function ColumnToolPanel() {
  const { state, columnApi, options } = useGrid();
  const [searchText, setSearchText] = useState('');

  const { columnDefs, columnState, rowGroupColumns, pivotColumns, valueColumns } = state;

  // Filter columns by search
  const filteredColumns = useMemo(() => {
    if (!searchText) return columnDefs;
    const search = searchText.toLowerCase();
    return columnDefs.filter(col =>
      col.headerName.toLowerCase().includes(search) ||
      col.field.toLowerCase().includes(search)
    );
  }, [columnDefs, searchText]);

  // Get column state
  const getColumnState = useCallback((field: string): ColumnState | undefined => {
    return columnState.find(cs => cs.colId === field);
  }, [columnState]);

  // Toggle column visibility
  const toggleColumnVisible = useCallback((field: string) => {
    const cs = getColumnState(field);
    columnApi.setColumnVisible(field, cs?.hide !== false);
  }, [columnApi, getColumnState]);

  // Toggle all columns
  const toggleAllColumns = useCallback((visible: boolean) => {
    columnDefs.forEach(col => {
      if (!col.lockVisible) {
        columnApi.setColumnVisible(col.field, visible);
      }
    });
  }, [columnDefs, columnApi]);

  // Handle drag start
  const handleDragStart = useCallback((e: React.DragEvent, column: ColumnDef) => {
    e.dataTransfer.setData('text/plain', column.field);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  // Handle drop on row group
  const handleDropOnRowGroup = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const field = e.dataTransfer.getData('text/plain');
    const column = columnDefs.find(c => c.field === field);
    if (column?.enableRowGroup && !rowGroupColumns.includes(field)) {
      columnApi.addRowGroupColumn(field);
    }
  }, [columnDefs, rowGroupColumns, columnApi]);

  // Handle drop on pivot
  const handleDropOnPivot = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const field = e.dataTransfer.getData('text/plain');
    const column = columnDefs.find(c => c.field === field);
    if (column?.enablePivot && !pivotColumns.includes(field)) {
      columnApi.addPivotColumn(field);
    }
  }, [columnDefs, pivotColumns, columnApi]);

  // Handle drop on values
  const handleDropOnValues = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const field = e.dataTransfer.getData('text/plain');
    const column = columnDefs.find(c => c.field === field);
    if (column?.enableValue && !valueColumns.includes(field)) {
      columnApi.addValueColumn(field);
    }
  }, [columnDefs, valueColumns, columnApi]);

  return (
    <div className="og-tool-panel og-column-tool-panel">
      {/* Search */}
      <div className="og-tool-panel-header">
        <input
          type="text"
          className="og-tool-panel-search"
          placeholder="Search columns..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
      </div>

      {/* Quick Actions */}
      <div className="og-tool-panel-actions">
        <button onClick={() => toggleAllColumns(true)}>Show All</button>
        <button onClick={() => toggleAllColumns(false)}>Hide All</button>
        <button onClick={() => columnApi.resetColumnState()}>Reset</button>
      </div>

      {/* Row Groups Section */}
      {options.rowGroupPanelShow !== 'never' && (
        <div
          className="og-tool-panel-section og-row-group-section"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropOnRowGroup}
        >
          <div className="og-tool-panel-section-header">
            <span>Row Groups</span>
          </div>
          <div className="og-tool-panel-section-content">
            {rowGroupColumns.length === 0 ? (
              <div className="og-tool-panel-placeholder">
                Drag columns here to group
              </div>
            ) : (
              rowGroupColumns.map((field) => {
                const column = columnDefs.find(c => c.field === field);
                return column ? (
                  <div key={field} className="og-tool-panel-pill">
                    <span>{column.headerName}</span>
                    <button
                      className="og-tool-panel-pill-remove"
                      onClick={() => columnApi.removeRowGroupColumn(field)}
                    >
                      ×
                    </button>
                  </div>
                ) : null;
              })
            )}
          </div>
        </div>
      )}

      {/* Pivot Section */}
      {options.pivotMode && options.pivotPanelShow !== 'never' && (
        <div
          className="og-tool-panel-section og-pivot-section"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropOnPivot}
        >
          <div className="og-tool-panel-section-header">
            <span>Pivot</span>
          </div>
          <div className="og-tool-panel-section-content">
            {pivotColumns.length === 0 ? (
              <div className="og-tool-panel-placeholder">
                Drag columns here to pivot
              </div>
            ) : (
              pivotColumns.map((field) => {
                const column = columnDefs.find(c => c.field === field);
                return column ? (
                  <div key={field} className="og-tool-panel-pill">
                    <span>{column.headerName}</span>
                    <button
                      className="og-tool-panel-pill-remove"
                      onClick={() => columnApi.removePivotColumn(field)}
                    >
                      ×
                    </button>
                  </div>
                ) : null;
              })
            )}
          </div>
        </div>
      )}

      {/* Values Section */}
      {options.pivotMode && (
        <div
          className="og-tool-panel-section og-values-section"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropOnValues}
        >
          <div className="og-tool-panel-section-header">
            <span>Values</span>
          </div>
          <div className="og-tool-panel-section-content">
            {valueColumns.length === 0 ? (
              <div className="og-tool-panel-placeholder">
                Drag columns here for values
              </div>
            ) : (
              valueColumns.map((field) => {
                const column = columnDefs.find(c => c.field === field);
                return column ? (
                  <div key={field} className="og-tool-panel-pill">
                    <span>{column.headerName}</span>
                    <select
                      className="og-tool-panel-agg-select"
                      value={column.aggFunc?.toString() || 'sum'}
                      onChange={(_e) => {
                        // Update aggregation function
                      }}
                    >
                      <option value="sum">Sum</option>
                      <option value="avg">Average</option>
                      <option value="count">Count</option>
                      <option value="min">Min</option>
                      <option value="max">Max</option>
                    </select>
                    <button
                      className="og-tool-panel-pill-remove"
                      onClick={() => columnApi.removeValueColumn(field)}
                    >
                      ×
                    </button>
                  </div>
                ) : null;
              })
            )}
          </div>
        </div>
      )}

      {/* Column List */}
      <div className="og-tool-panel-section og-columns-section">
        <div className="og-tool-panel-section-header">
          <span>Columns</span>
        </div>
        <div className="og-tool-panel-column-list">
          {filteredColumns.map((column) => {
            const cs = getColumnState(column.field);
            const isVisible = cs?.hide !== true;
            const isGrouped = rowGroupColumns.includes(column.field);
            const isPivoted = pivotColumns.includes(column.field);
            const isValue = valueColumns.includes(column.field);

            return (
              <div
                key={column.field}
                className={clsx('og-tool-panel-column-item', {
                  'og-column-hidden': !isVisible,
                  'og-column-grouped': isGrouped,
                  'og-column-pivoted': isPivoted,
                  'og-column-value': isValue,
                })}
                draggable={!column.suppressMovable}
                onDragStart={(e) => handleDragStart(e, column)}
              >
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={() => toggleColumnVisible(column.field)}
                  disabled={column.lockVisible}
                />
                <span className="og-column-item-label">{column.headerName}</span>
                <div className="og-column-item-badges">
                  {isGrouped && <span className="og-badge og-badge-group">G</span>}
                  {isPivoted && <span className="og-badge og-badge-pivot">P</span>}
                  {isValue && <span className="og-badge og-badge-value">V</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Note: ColumnGroupItem component is available for future use with grouped columns
